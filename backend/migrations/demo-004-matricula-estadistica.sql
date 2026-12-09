-- demo-004: paridad con produccion, migraciones 139, 140 y 141

-- ===== 139-estudiantes-matricula-sie.sql =====
-- 139: Estado de matricula igual al SIE (EFECTIVO, PROMOVIDO, REPROBADO,
-- RETIRADO TRASLADO, RETIRADO ABANDONO, NO INCORPORADO).
-- No cambia nada existente: todos nacen EFECTIVO y estado sigue 'activo'.
-- Al marcar un retiro o no incorporado, estado pasa a 'retirado' (valor que
-- ya permite estudiantes_estado_check), asi la promocion de gestion, que
-- filtra estado = 'activo', ya no lo toma en cuenta.

BEGIN;

ALTER TABLE public.estudiantes
  ADD COLUMN IF NOT EXISTS matricula     text NOT NULL DEFAULT 'EFECTIVO',
  ADD COLUMN IF NOT EXISTS fecha_retiro  date,
  ADD COLUMN IF NOT EXISTS motivo_retiro text;

ALTER TABLE public.estudiantes DROP CONSTRAINT IF EXISTS estudiantes_matricula_check;
ALTER TABLE public.estudiantes ADD CONSTRAINT estudiantes_matricula_check
  CHECK (matricula IN ('EFECTIVO','PROMOVIDO','REPROBADO',
                       'RETIRADO TRASLADO','RETIRADO ABANDONO','NO INCORPORADO'));

-- Mantiene estado sincronizado con matricula (no toca a los egresados)
CREATE OR REPLACE FUNCTION public.estudiantes_sync_matricula()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.estado = 'egresado' THEN RETURN NEW; END IF;
  IF NEW.matricula IN ('RETIRADO TRASLADO','RETIRADO ABANDONO','NO INCORPORADO') THEN
    NEW.estado := 'retirado';
  ELSIF NEW.estado = 'retirado' THEN
    NEW.estado := 'activo';
    NEW.fecha_retiro := NULL;
    NEW.motivo_retiro := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_estudiantes_sync_matricula ON public.estudiantes;
CREATE TRIGGER trg_estudiantes_sync_matricula
  BEFORE UPDATE OF matricula ON public.estudiantes
  FOR EACH ROW EXECUTE FUNCTION public.estudiantes_sync_matricula();

-- Marcar o deshacer un retiro. Solo director o secretaria del mismo colegio.
-- PROMOVIDO y REPROBADO no se marcan aqui: los calcula la estadistica con notas.
CREATE OR REPLACE FUNCTION public.marcar_matricula(
  p_estudiante_id uuid, p_matricula text,
  p_fecha date DEFAULT NULL, p_motivo text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_col uuid; v_estado text;
BEGIN
  SELECT colegio_id, estado INTO v_col, v_estado FROM public.estudiantes WHERE id = p_estudiante_id;
  IF v_col IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Estudiante no encontrado');
  END IF;
  IF NOT (public.es_superadmin() OR EXISTS (
       SELECT 1 FROM public.usuarios u
       WHERE u.id = auth.uid() AND u.activo AND u.colegio_id = v_col
         AND u.rol IN ('director','secretaria'))) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Sin permisos sobre este estudiante');
  END IF;
  IF v_estado = 'egresado' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'El estudiante ya egresó');
  END IF;
  IF p_matricula NOT IN ('EFECTIVO','RETIRADO TRASLADO','RETIRADO ABANDONO','NO INCORPORADO') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Estado no permitido');
  END IF;

  UPDATE public.estudiantes
     SET matricula     = p_matricula,
         fecha_retiro  = CASE WHEN p_matricula = 'EFECTIVO' THEN NULL ELSE COALESCE(p_fecha, current_date) END,
         motivo_retiro = CASE WHEN p_matricula = 'EFECTIVO' THEN NULL ELSE NULLIF(trim(p_motivo), '') END
   WHERE id = p_estudiante_id;
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE ALL ON FUNCTION public.marcar_matricula(uuid, text, date, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.marcar_matricula(uuid, text, date, text) TO authenticated;

COMMIT;

-- ===== 140-reporte-notas-periodo-sin-retirados.sql =====
-- 140: reporte_notas_periodo (pestaña Reportes del director) deja de contar a
-- los estudiantes retirados o no incorporados (estado = 'retirado', ver 139).
-- Unico cambio respecto a la version vigente: la condicion NOT EXISTS del final.

CREATE OR REPLACE FUNCTION public.reporte_notas_periodo(p_trimestre integer, p_nivel text DEFAULT NULL::text)
 RETURNS TABLE(estudiante_id uuid, estudiante text, carnet text, materia_id uuid, materia text, curso_id uuid, curso text, nivel text, trimestre integer, nota_final numeric, estado text, nota_hacer numeric, nota_saber numeric, ser_estado text, decidir_estado text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'No hay sesión activa';
  END IF;

  IF NOT public.es_director() THEN
    RAISE EXCEPTION 'Solo el director puede consultar este reporte';
  END IF;

  IF public.mi_colegio_id() IS NULL THEN
    RAISE EXCEPTION 'El director no tiene colegio asignado';
  END IF;

  IF p_trimestre IS NULL OR p_trimestre < 1 THEN
    RAISE EXCEPTION 'Trimestre inválido';
  END IF;

  RETURN QUERY
  WITH cal AS (
    SELECT c.estudiante_id, c.materia_id, c.trimestre,
           bool_or(c.nota_ser IS NOT NULL)     AS ser_ok,
           bool_or(c.nota_decidir IS NOT NULL) AS decidir_ok
    FROM public.calificaciones c
    WHERE c.trimestre = p_trimestre
    GROUP BY c.estudiante_id, c.materia_id, c.trimestre
  )
  SELECT DISTINCT ON (nf.estudiante_id, nf.materia_id)
    nf.estudiante_id,
    nf.estudiante::text,
    nf.carnet::text,
    nf.materia_id,
    nf.materia::text,
    nf.curso_id,
    nf.curso::text,
    nf.nivel::text,
    nf.trimestre::integer,
    nf.nota_final::numeric,
    nf.estado::text,
    nf.promedio_hacer::numeric,
    nf.promedio_saber::numeric,
    (CASE WHEN COALESCE(c.ser_ok, false)     THEN 'calificada' ELSE 'pendiente' END)::text,
    (CASE WHEN COALESCE(c.decidir_ok, false) THEN 'calificada' ELSE 'pendiente' END)::text
  FROM public.notas_finales nf
  LEFT JOIN cal c
    ON c.estudiante_id = nf.estudiante_id
   AND c.materia_id    = nf.materia_id
   AND c.trimestre     = nf.trimestre
  WHERE nf.colegio_id = public.mi_colegio_id()
    AND nf.trimestre  = p_trimestre
    AND (nf.nota_final > 0 OR nf.promedio_hacer IS NOT NULL OR nf.promedio_saber IS NOT NULL)
    AND (p_nivel IS NULL OR btrim(p_nivel) = '' OR nf.nivel = p_nivel)
    AND NOT EXISTS (SELECT 1 FROM public.estudiantes e
                     WHERE e.id = nf.estudiante_id AND e.estado = 'retirado')
  ORDER BY
    nf.estudiante_id,
    nf.materia_id,
    nf.nota_final DESC;
END;
$function$;

-- ===== 141-notas-anuales-lote.sql =====
-- 141: notas_anuales_lote. Reemplaza, en una sola llamada, las dos consultas
-- paginadas de calcularPromedioAnualLote (notas_finales + notas). Antes, cada
-- pagina de 1000 filas recalculaba la vista notas_finales (3-4 s por pagina).
-- Devuelve solo los trimestres con al menos una nota real de actividad (misma
-- regla que ya aplicaba el frontend). Devuelve jsonb para no quedar cortado
-- por el limite de filas de PostgREST.
-- SECURITY INVOKER: respeta las mismas politicas RLS que la consulta anterior.

CREATE OR REPLACE FUNCTION public.notas_anuales_lote(p_estudiantes uuid[], p_materias uuid[] DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'estudiante_id', nf.estudiante_id,
           'materia_id',    nf.materia_id,
           'materia',       nf.materia,
           'trimestre',     nf.trimestre,
           'nota_final',    nf.nota_final)), '[]'::jsonb)
    FROM public.notas_finales nf
   WHERE nf.estudiante_id = ANY (p_estudiantes)
     AND (p_materias IS NULL OR nf.materia_id = ANY (p_materias))
     AND EXISTS (SELECT 1
                   FROM public.notas n
                   JOIN public.actividades a ON a.id = n.actividad_id
                  WHERE n.estudiante_id = nf.estudiante_id
                    AND a.materia_id    = nf.materia_id
                    AND a.trimestre     = nf.trimestre);
$$;

REVOKE ALL ON FUNCTION public.notas_anuales_lote(uuid[], uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.notas_anuales_lote(uuid[], uuid[]) TO authenticated;
