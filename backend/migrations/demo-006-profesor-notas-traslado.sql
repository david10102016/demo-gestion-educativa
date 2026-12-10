-- demo-006: paridad con produccion, migracion 143
-- 143: Notas de traslado de Calificaciones (profesor) sin recorrer todas las notas del curso.
-- Problema medido (09-dic): la consulta de vista-calificaciones.js (notas con actividades!inner)
-- obliga a la base a empezar por TODAS las notas de los estudiantes del curso (todas las
-- materias y trimestres) y aplicar la RLS anidada a cada una: 2.813 notas, 2.876 ms, 0 filas.
-- Promedio por la API: 3,3 s (865 llamadas), maximo 6,4 s. Riesgo: statement_timeout = 8s.
-- Solucion: funcion que empieza por las pocas actividades de esa materia y trimestre en OTROS
-- paralelos y luego busca las notas de los estudiantes del curso. Misma forma de datos que
-- esperaba el frontend: [{ estudiante_id, valor, act: { tipo, max_puntos, materia_id,
-- trimestre, curso_id, curso: { nombre_completo } } }].
-- Permiso: profesor asignado (activo) a esa materia y curso, o director de ese colegio.
-- Cualquier otro usuario recibe una lista vacia.

CREATE OR REPLACE FUNCTION public.profesor_notas_traslado(
  p_curso_id uuid, p_materia_id uuid, p_trimestre integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_col uuid;
BEGIN
  SELECT colegio_id INTO v_col FROM public.cursos WHERE id = p_curso_id;
  IF v_col IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  IF NOT (
       EXISTS (SELECT 1 FROM public.asignaciones_profesor ap
                WHERE ap.profesor_id = auth.uid()
                  AND ap.materia_id  = p_materia_id
                  AND ap.curso_id    = p_curso_id
                  AND ap.activo)
    OR (public.es_director() AND v_col = public.mi_colegio_id())
  ) THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'estudiante_id', n.estudiante_id,
             'valor',         n.valor,
             'act', jsonb_build_object(
                      'tipo',       a.tipo,
                      'max_puntos', a.max_puntos,
                      'materia_id', a.materia_id,
                      'trimestre',  a.trimestre,
                      'curso_id',   a.curso_id,
                      'curso',      jsonb_build_object('nombre_completo', c.nombre_completo))))
      FROM public.actividades a
      JOIN public.notas n        ON n.actividad_id = a.id
      JOIN public.estudiantes e  ON e.id = n.estudiante_id
      LEFT JOIN public.cursos c  ON c.id = a.curso_id
     WHERE a.materia_id = p_materia_id
       AND a.trimestre  = p_trimestre
       AND a.curso_id  <> p_curso_id
       AND e.curso_id   = p_curso_id
       AND e.colegio_id = v_col
  ), '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.profesor_notas_traslado(uuid, uuid, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.profesor_notas_traslado(uuid, uuid, integer) TO authenticated;
