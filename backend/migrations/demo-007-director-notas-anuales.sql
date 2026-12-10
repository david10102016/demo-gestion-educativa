-- demo-007 (= 145 de produccion): director_notas_anuales. Estadistica final, promocion y centralizador del
-- director leian notas_anuales_lote (141) con la RLS anidada de notas_finales:
-- con todo el colegio pasaba el corte de 8 s (error 57014) y la tabla mostraba
-- pendientes falsos. Sin RLS la misma lectura tarda ~0,5 s (Buena Fe, 9-dic-2026).
--
-- SECURITY DEFINER: salta la RLS. Su unica proteccion es el control de abajo:
--   - sin sesion -> NULL
--   - director -> solo estudiantes de SU colegio (mi_colegio_id()); los ids de
--     otro colegio se ignoran
--   - superadmin -> cualquier estudiante
--   - cualquier otro rol -> NULL (el frontend usa entonces notas_anuales_lote, 141)
-- Solo lectura. Mismo formato de salida que notas_anuales_lote.
-- No eliminar salvo emergencia ni quitar estos controles. Ver RENDIMIENTO_CONSULTAS.md

CREATE OR REPLACE FUNCTION public.director_notas_anuales(p_estudiantes uuid[], p_materias uuid[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_super boolean;
  v_col   uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  v_super := COALESCE(public.es_superadmin(), false);
  IF NOT v_super THEN
    IF NOT COALESCE(public.es_director(), false) THEN
      RETURN NULL;
    END IF;
    v_col := public.mi_colegio_id();
    IF v_col IS NULL THEN
      RETURN NULL;
    END IF;
  END IF;

  RETURN (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'estudiante_id', nf.estudiante_id,
             'materia_id',    nf.materia_id,
             'materia',       nf.materia,
             'trimestre',     nf.trimestre,
             'nota_final',    nf.nota_final)), '[]'::jsonb)
      FROM public.notas_finales nf
      JOIN public.estudiantes e ON e.id = nf.estudiante_id
     WHERE nf.estudiante_id = ANY (p_estudiantes)
       AND (v_super OR e.colegio_id = v_col)
       AND (p_materias IS NULL OR nf.materia_id = ANY (p_materias))
       AND EXISTS (SELECT 1
                     FROM public.notas n
                     JOIN public.actividades a ON a.id = n.actividad_id
                    WHERE n.estudiante_id = nf.estudiante_id
                      AND a.materia_id    = nf.materia_id
                      AND a.trimestre     = nf.trimestre)
  );
END;
$$;

COMMENT ON FUNCTION public.director_notas_anuales(uuid[], uuid[]) IS
  'SECURITY DEFINER: salta la RLS. No eliminar salvo emergencia ni quitar la verificacion de director/superadmin y del colegio. Ver RENDIMIENTO_CONSULTAS.md';

REVOKE ALL ON FUNCTION public.director_notas_anuales(uuid[], uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.director_notas_anuales(uuid[], uuid[]) TO authenticated;
