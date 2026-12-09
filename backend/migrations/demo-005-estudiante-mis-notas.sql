-- demo-005: paridad con produccion, migracion 142
-- 142: Lectura rapida de las notas del propio estudiante.
-- Problema medido (09-dic): la vista notas_finales (security_invoker) consultada por el
-- estudiante expande las politicas RLS anidadas de 8+ tablas: plan de ~1.700 lineas para
-- 9 filas; por la API promedio ~500 ms y picos de 4-5 s (pg_stat_statements). Sin RLS la
-- misma consulta tarda ~20 ms.
-- Solucion: funcion SECURITY DEFINER que solo devuelve las filas de auth.uid() (el
-- estudiante que llama), con el mismo calculo de la vista. No recibe ningun id del
-- navegador. Usada por Mis notas, Inicio y el detalle de materia del panel del estudiante.

CREATE OR REPLACE FUNCTION public.estudiante_mis_notas(
  p_trimestre integer DEFAULT NULL,
  p_materias  uuid[]  DEFAULT NULL)
RETURNS TABLE(materia_id uuid, materia text, trimestre integer,
              promedio_hacer numeric, promedio_saber numeric,
              nota_ser numeric, nota_decidir numeric, nota_final numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT nf.materia_id, nf.materia::text, nf.trimestre::integer,
         nf.promedio_hacer, nf.promedio_saber, nf.nota_ser, nf.nota_decidir, nf.nota_final
    FROM public.notas_finales nf
    JOIN public.estudiantes e ON e.id = nf.estudiante_id
   WHERE nf.estudiante_id = auth.uid()
     AND e.colegio_id = nf.colegio_id
     AND (p_trimestre IS NULL OR nf.trimestre = p_trimestre)
     AND (p_materias IS NULL OR nf.materia_id = ANY (p_materias))
$$;

REVOKE ALL ON FUNCTION public.estudiante_mis_notas(integer, uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.estudiante_mis_notas(integer, uuid[]) TO authenticated;
