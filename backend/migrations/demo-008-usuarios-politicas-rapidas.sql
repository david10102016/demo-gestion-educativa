-- demo-008 (= 146 de produccion): politicas de usuarios mas rapidas (lista de estudiantes del director y
-- toda pantalla que lee nombres de usuarios).
-- Diagnostico (9-dic-2026, Buena Fe, director): la lista de 1.171 estudiantes
-- tardaba 1,2 s en la base y ~5,9 s en el navegador. Dos politicas se
-- evaluaban FILA POR FILA aunque su respuesta depende solo de quien consulta:
--   usuarios_select_tutor_colegio        (~0,64 ms por fila: RLS de tutores_familia)
--   usuarios_select_profesor_estudiantes (~0,26 ms por fila: RLS de estudiantes y asignaciones)
-- Cambio: cada politica compara contra una lista calculada UNA vez por consulta
-- por una funcion SECURITY DEFINER (mismo patron que la 122).
-- QUIEN VE QUE NO CAMBIA: las funciones reproducen las condiciones que hoy
-- aplica la RLS de tutores_familia, estudiantes, asignaciones_profesor y cursos.
-- Las demas politicas de usuarios no se tocan.
-- Reversion: ver el bloque comentado al final de este archivo.
-- No eliminar estas funciones ni quitar sus condiciones. Ver RENDIMIENTO_CONSULTAS.md

BEGIN;

-- Colegios en los que quien consulta es tutor de familia (tutores_familia.id = auth.uid()).
-- Equivale a la subconsulta anterior: el tutor siempre ve su propia fila (tutores_select_propio).
CREATE OR REPLACE FUNCTION public.mis_colegios_tutor_familia()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT tf.colegio_id
    FROM public.tutores_familia tf
   WHERE auth.uid() IS NOT NULL
     AND tf.id = auth.uid();
$$;

-- Estudiantes que la politica anterior dejaba ver al profesor: estudiantes de
-- cursos con asignacion activa suya, filtrados con las mismas condiciones que la
-- RLS de asignaciones_profesor (curso de su colegio o su propio curso) y de
-- estudiantes (las cinco politicas SELECT de estudiantes).
CREATE OR REPLACE FUNCTION public.mis_estudiantes_profesor()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT DISTINCT e.id
    FROM public.asignaciones_profesor ap
    JOIN public.estudiantes e ON e.curso_id = ap.curso_id
    LEFT JOIN public.cursos c ON c.id = ap.curso_id
   WHERE auth.uid() IS NOT NULL
     AND ap.profesor_id = auth.uid()
     AND ap.activo = true
     -- RLS de asignaciones_profesor (fila propia)
     AND (c.colegio_id = public.mi_colegio_id() OR ap.curso_id = public.mi_curso_id())
     -- RLS de estudiantes
     AND (
          (public.es_profesor() AND e.colegio_id = public.mi_colegio_id() AND public.usuario_activo(e.id))
       OR (public.es_secretaria() AND e.colegio_id = public.mi_colegio_id())
       OR e.id = auth.uid()
       OR (public.es_director() AND e.colegio_id = public.mi_colegio_id())
       OR (e.colegio_id = public.mi_colegio_id() AND EXISTS (
             SELECT 1 FROM public.tutor_estudiante te
              WHERE te.estudiante_id = e.id AND te.tutor_id = auth.uid() AND te.activo))
     );
$$;

COMMENT ON FUNCTION public.mis_colegios_tutor_familia() IS
  'Usada por la politica usuarios_select_tutor_colegio (146). SECURITY DEFINER: no eliminar ni cambiar sin repetir las pruebas de aislamiento. Ver RENDIMIENTO_CONSULTAS.md';
COMMENT ON FUNCTION public.mis_estudiantes_profesor() IS
  'Usada por la politica usuarios_select_profesor_estudiantes (146). SECURITY DEFINER: no eliminar ni cambiar sin repetir las pruebas de aislamiento. Ver RENDIMIENTO_CONSULTAS.md';

REVOKE ALL ON FUNCTION public.mis_colegios_tutor_familia() FROM public;
REVOKE ALL ON FUNCTION public.mis_estudiantes_profesor() FROM public;
-- anon tambien: las politicas son para todos los roles; sin sesion no devuelven nada
GRANT EXECUTE ON FUNCTION public.mis_colegios_tutor_familia() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.mis_estudiantes_profesor() TO authenticated, anon;

-- IN (SELECT ...) se calcula una sola vez por consulta (subplan con hash)
ALTER POLICY usuarios_select_tutor_colegio ON public.usuarios
  USING (colegio_id IN (SELECT public.mis_colegios_tutor_familia()));

ALTER POLICY usuarios_select_profesor_estudiantes ON public.usuarios
  USING (id IN (SELECT public.mis_estudiantes_profesor()));

COMMIT;

-- ---------------------------------------------------------------------------
-- REVERSION (solo en emergencia). Vuelve las dos politicas a su texto anterior
-- a la 146. Para usarla, copiar SIN los "-- " del inicio y ejecutar.
-- Las funciones quedan sin uso (se pueden dejar).
--
-- BEGIN;
-- ALTER POLICY usuarios_select_tutor_colegio ON public.usuarios
--   USING (EXISTS ( SELECT 1
--      FROM tutores_familia tf
--     WHERE ((tf.id = auth.uid()) AND (tf.colegio_id = usuarios.colegio_id))));
-- ALTER POLICY usuarios_select_profesor_estudiantes ON public.usuarios
--   USING (EXISTS ( SELECT 1
--      FROM (estudiantes e
--        JOIN asignaciones_profesor ap ON ((ap.curso_id = e.curso_id)))
--     WHERE ((e.id = usuarios.id) AND (ap.profesor_id = auth.uid()) AND (ap.activo = true))));
-- COMMIT;
