-- demo-002-sie-vinculo.sql
-- SOLO DEMO. Migraciones 133 a 138 de producción, en orden, sin cambios.
-- Verificado en vivo en el demo (09-dic-2026): no hay tablas sie*, existen las funciones base,
-- asesor_datos_libreta es idéntica a la de producción y los nombres de materias coinciden con el catálogo.

-- ================= 133-sie-catalogo-equivalencias.sql =================
-- 133-sie-catalogo-equivalencias.sql
-- Vínculo con el SIE, etapa 1 (plan claude/PLAN_VINCULO_SIE.md, secciones 3.4 y 6.2).
--
-- QUÉ HACE (solo agrega, no modifica ni borra datos existentes):
--   1. sie_catalogo: áreas oficiales del SIE (código del Ministerio, nombre, nivel, grados en que aplica).
--      Una sola tabla para toda la plataforma (sin colegio_id). Lectura: usuarios autenticados.
--      Escritura: solo superadmin.
--   2. sie_equivalencias: materia de cada colegio -> código SIE. Con colegio_id y RLS:
--      cada colegio ve y edita solo lo suyo (director); superadmin ve todo.
--   3. Reglas por trigger: la materia es del mismo colegio, el nivel coincide con el del código,
--      y ningún código se repite en un colegio, salvo los que admiten varias materias (1039).
--   4. Carga inicial: el catálogo (23 códigos) y las equivalencias de todos los colegios
--      (incluida la PLANTILLA BASE) por nombre exacto; las técnicas especializadas -> 1039.
--      Las materias sin pareja (ej. "Asistencia") quedan SIN fila: el director decide después.
--
-- Verificado en vivo (8-dic-2026): no existen tablas *sie*; existen mi_colegio_id(), es_director()
-- y es_superadmin(); los nombres de materias de los 5 colegios coinciden con los oficiales del SIE.
-- Probado en PostgreSQL 16 local con 2 colegios ficticios: aislamiento por rol (ver pruebas aparte).
-- Idempotente: se puede ejecutar más de una vez.

BEGIN;

-- ---------------------------------------------------------------
-- 1. Catálogo nacional
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sie_catalogo (
  codigo          TEXT PRIMARY KEY CHECK (codigo ~ '^[0-9]{4}$'),
  nombre_oficial  TEXT NOT NULL,
  nivel           TEXT NOT NULL CHECK (nivel IN ('Primaria','Secundaria')),
  grado_desde     INT  NOT NULL CHECK (grado_desde BETWEEN 1 AND 6),
  grado_hasta     INT  NOT NULL CHECK (grado_hasta BETWEEN 1 AND 6),
  orden_sie       INT  NOT NULL,
  admite_varias   BOOLEAN NOT NULL DEFAULT false,  -- true solo 1039 (especialidades técnicas)
  activo          BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (grado_desde <= grado_hasta)
);
COMMENT ON TABLE public.sie_catalogo IS
  'Áreas oficiales del SIE (Ministerio de Educación). Lo mantiene solo el superadmin, copiando del SIE.';

ALTER TABLE public.sie_catalogo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sie_catalogo_select ON public.sie_catalogo;
CREATE POLICY sie_catalogo_select ON public.sie_catalogo
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS sie_catalogo_superadmin ON public.sie_catalogo;
CREATE POLICY sie_catalogo_superadmin ON public.sie_catalogo
  FOR ALL TO authenticated
  USING (public.es_superadmin()) WITH CHECK (public.es_superadmin());

REVOKE ALL ON public.sie_catalogo FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sie_catalogo TO authenticated;

INSERT INTO public.sie_catalogo (codigo, nombre_oficial, nivel, grado_desde, grado_hasta, orden_sie, admite_varias) VALUES
  -- Secundaria (orden de filas de la ventana de calificaciones del SIE)
  ('1031','Comunicación y Lenguajes: Lengua Castellana y Originaria','Secundaria',1,6, 1,false),
  ('1032','Lengua Extranjera','Secundaria',1,6, 2,false),
  ('1033','Ciencias Sociales','Secundaria',1,6, 3,false),
  ('1034','Educación Física y Deportes','Secundaria',1,6, 4,false),
  ('1035','Educación Musical','Secundaria',1,6, 5,false),
  ('1036','Artes Plásticas y Visuales','Secundaria',1,6, 6,false),
  ('1037','Matemática','Secundaria',1,6, 7,false),
  ('1038','Técnica Tecnológica General','Secundaria',1,3, 8,false),
  ('1039','Técnica Tecnológica Especializada','Secundaria',4,6, 8,true),
  ('1040','Ciencias Naturales: Biología - Geografía','Secundaria',1,6, 9,false),
  ('1041','Ciencias Naturales: Física','Secundaria',3,6,10,false),
  ('1042','Ciencias Naturales: Química','Secundaria',3,6,11,false),
  ('1043','Cosmovisiones, Filosofía y Sicología','Secundaria',1,6,12,false),
  ('1044','Valores, Espiritualidad y Religiones','Secundaria',1,6,13,false),
  -- Primaria (1016 no existe en el SIE)
  ('1011','Comunicación y Lenguajes','Primaria',1,6,1,false),
  ('1012','Ciencias Sociales','Primaria',1,6,2,false),
  ('1013','Educación Física y Deportes','Primaria',1,6,3,false),
  ('1014','Educación Musical','Primaria',1,6,4,false),
  ('1015','Artes Plásticas y Visuales','Primaria',1,6,5,false),
  ('1010','Matemática','Primaria',1,6,6,false),
  ('1017','Técnica Tecnológica','Primaria',1,6,7,false),
  ('1018','Ciencias Naturales','Primaria',1,6,8,false),
  ('1019','Valores, Espiritualidad y Religiones','Primaria',1,6,9,false)
ON CONFLICT (codigo) DO NOTHING;

-- ---------------------------------------------------------------
-- 2. Equivalencias por colegio
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sie_equivalencias (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  colegio_id  UUID NOT NULL REFERENCES public.colegios(id) ON DELETE CASCADE,
  materia_id  UUID NOT NULL REFERENCES public.materias(id) ON DELETE CASCADE,
  codigo      TEXT NOT NULL REFERENCES public.sie_catalogo(codigo),
  estado      TEXT NOT NULL DEFAULT 'sugerido' CHECK (estado IN ('sugerido','elegido')),
  updated_by  UUID DEFAULT auth.uid(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (materia_id)
);
COMMENT ON TABLE public.sie_equivalencias IS
  'Materia de la plataforma -> área del SIE, por colegio. Manda el código, no el nombre.';
CREATE INDEX IF NOT EXISTS sie_equivalencias_colegio_idx ON public.sie_equivalencias (colegio_id);

-- Reglas de integridad
CREATE OR REPLACE FUNCTION public.sie_equivalencias_validar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  v_mat_colegio uuid; v_mat_nivel text; v_cat public.sie_catalogo%ROWTYPE;
BEGIN
  SELECT colegio_id, nivel INTO v_mat_colegio, v_mat_nivel FROM public.materias WHERE id = NEW.materia_id;
  IF v_mat_colegio IS NULL OR v_mat_colegio IS DISTINCT FROM NEW.colegio_id THEN
    RAISE EXCEPTION 'La materia no pertenece a este colegio';
  END IF;
  SELECT * INTO v_cat FROM public.sie_catalogo WHERE codigo = NEW.codigo;
  IF NOT v_cat.activo THEN
    RAISE EXCEPTION 'El código SIE % está inactivo', NEW.codigo;
  END IF;
  IF v_mat_nivel IS DISTINCT FROM v_cat.nivel THEN
    RAISE EXCEPTION 'El código SIE % es de %, la materia es de %', NEW.codigo, v_cat.nivel, v_mat_nivel;
  END IF;
  IF NOT v_cat.admite_varias AND EXISTS (
       SELECT 1 FROM public.sie_equivalencias e
        WHERE e.colegio_id = NEW.colegio_id AND e.codigo = NEW.codigo AND e.id <> NEW.id) THEN
    RAISE EXCEPTION 'El código SIE % ya está asignado a otra materia de este colegio', NEW.codigo;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.colegio_id IS DISTINCT FROM OLD.colegio_id THEN
    RAISE EXCEPTION 'No se puede cambiar el colegio de una equivalencia';
  END IF;
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sie_equivalencias_validar ON public.sie_equivalencias;
CREATE TRIGGER trg_sie_equivalencias_validar
  BEFORE INSERT OR UPDATE ON public.sie_equivalencias
  FOR EACH ROW EXECUTE FUNCTION public.sie_equivalencias_validar();

ALTER TABLE public.sie_equivalencias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sie_equiv_select ON public.sie_equivalencias;
CREATE POLICY sie_equiv_select ON public.sie_equivalencias
  FOR SELECT TO authenticated
  USING (colegio_id = public.mi_colegio_id() OR public.es_superadmin());

DROP POLICY IF EXISTS sie_equiv_insert ON public.sie_equivalencias;
CREATE POLICY sie_equiv_insert ON public.sie_equivalencias
  FOR INSERT TO authenticated
  WITH CHECK ((public.es_director() AND colegio_id = public.mi_colegio_id()) OR public.es_superadmin());

DROP POLICY IF EXISTS sie_equiv_update ON public.sie_equivalencias;
CREATE POLICY sie_equiv_update ON public.sie_equivalencias
  FOR UPDATE TO authenticated
  USING      ((public.es_director() AND colegio_id = public.mi_colegio_id()) OR public.es_superadmin())
  WITH CHECK ((public.es_director() AND colegio_id = public.mi_colegio_id()) OR public.es_superadmin());

DROP POLICY IF EXISTS sie_equiv_delete ON public.sie_equivalencias;
CREATE POLICY sie_equiv_delete ON public.sie_equivalencias
  FOR DELETE TO authenticated
  USING ((public.es_director() AND colegio_id = public.mi_colegio_id()) OR public.es_superadmin());

REVOKE ALL ON public.sie_equivalencias FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sie_equivalencias TO authenticated;

-- ---------------------------------------------------------------
-- 3. Carga inicial de equivalencias por nombre (todos los colegios, incluida la plantilla)
--    Comparación sin mayúsculas ni espacios extremos; solo materias activas.
-- ---------------------------------------------------------------
INSERT INTO public.sie_equivalencias (colegio_id, materia_id, codigo, estado)
SELECT colegio_id, materia_id, codigo, 'sugerido'
FROM (
  SELECT m.colegio_id, m.id AS materia_id,
         CASE WHEN m.nivel = 'Secundaria' AND m.es_tecnica THEN '1039' ELSE c.codigo END AS codigo,
         row_number() OVER (PARTITION BY m.colegio_id,
                            CASE WHEN m.nivel = 'Secundaria' AND m.es_tecnica THEN m.id::text ELSE c.codigo END
                            ORDER BY m.created_at, m.id) AS n
  FROM public.materias m
  LEFT JOIN public.sie_catalogo c
         ON c.nivel = m.nivel AND lower(trim(c.nombre_oficial)) = lower(trim(m.nombre))
  WHERE m.colegio_id IS NOT NULL
    AND m.activo
    AND (c.codigo IS NOT NULL OR (m.nivel = 'Secundaria' AND m.es_tecnica))
) x
WHERE n = 1                                   -- si un colegio tuviera dos materias con el mismo nombre, solo la primera
  AND NOT EXISTS (SELECT 1 FROM public.sie_equivalencias e WHERE e.materia_id = x.materia_id)
  AND NOT EXISTS (SELECT 1 FROM public.sie_equivalencias e JOIN public.sie_catalogo k ON k.codigo = e.codigo
                   WHERE e.colegio_id = x.colegio_id AND e.codigo = x.codigo AND NOT k.admite_varias);

COMMIT;

-- ---------------------------------------------------------------
-- VERIFICACIÓN (solo lectura, ejecutar después):
-- select c.nombre colegio,
--        count(*) filter (where e.id is not null) vinculadas,
--        count(*) filter (where e.id is null) sin_pareja,
--        string_agg(m.nombre, ', ') filter (where e.id is null) materias_sin_pareja
--   from materias m join colegios c on c.id=m.colegio_id
--   left join sie_equivalencias e on e.materia_id=m.id
--  where m.activo group by c.nombre order by c.nombre;
--
-- REVERTIR (solo si hace falta; borra solo lo creado por esta migración):
-- BEGIN;
-- DROP TABLE IF EXISTS public.sie_equivalencias;
-- DROP FUNCTION IF EXISTS public.sie_equivalencias_validar();
-- DROP TABLE IF EXISTS public.sie_catalogo;
-- COMMIT;

-- ================= 134-sie-guardar-equivalencias.sql =================
-- 134-sie-guardar-equivalencias.sql
-- Vínculo con el SIE, etapa 2: guardado atómico de la pantalla "Equivalencias con el SIE" del director.
--
-- Recibe la lista de cambios [{materia_id, codigo|null}] y la aplica en UNA transacción:
-- si un cambio falla (código repetido, nivel distinto, materia de otro colegio), no se guarda ninguno.
-- codigo = null  -> la materia "No va al SIE" (se quita su vínculo).
-- SECURITY INVOKER: corre con los permisos del director; las políticas RLS y el trigger de la
-- migración 133 siguen aplicando. Solo el director (o el superadmin no) puede usarla: exige es_director().
-- Idempotente (create or replace).

BEGIN;

CREATE OR REPLACE FUNCTION public.sie_guardar_equivalencias(p_cambios jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  v_colegio uuid := public.mi_colegio_id();
  v_ids uuid[];
  v_n int := 0;
BEGIN
  IF NOT public.es_director() OR v_colegio IS NULL THEN
    RAISE EXCEPTION 'Solo el director del colegio puede cambiar las equivalencias';
  END IF;
  IF jsonb_typeof(p_cambios) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Formato de cambios no válido';
  END IF;

  SELECT array_agg((x->>'materia_id')::uuid) INTO v_ids FROM jsonb_array_elements(p_cambios) x;
  IF v_ids IS NULL THEN RETURN 0; END IF;

  -- Todas las materias deben ser del colegio del director
  IF EXISTS (SELECT 1 FROM unnest(v_ids) i
              WHERE NOT EXISTS (SELECT 1 FROM public.materias m WHERE m.id = i AND m.colegio_id = v_colegio)) THEN
    RAISE EXCEPTION 'Hay materias que no pertenecen a tu colegio';
  END IF;

  -- Primero se quitan los vínculos de las materias cambiadas (permite intercambiar códigos)
  DELETE FROM public.sie_equivalencias WHERE colegio_id = v_colegio AND materia_id = ANY (v_ids);

  INSERT INTO public.sie_equivalencias (colegio_id, materia_id, codigo, estado)
  SELECT v_colegio, (x->>'materia_id')::uuid, x->>'codigo', 'elegido'
    FROM jsonb_array_elements(p_cambios) x
   WHERE nullif(x->>'codigo', '') IS NOT NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;

REVOKE ALL ON FUNCTION public.sie_guardar_equivalencias(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sie_guardar_equivalencias(jsonb) TO authenticated;

COMMIT;

-- VERIFICACIÓN (solo lectura):
-- select proname, prosecdef from pg_proc where proname = 'sie_guardar_equivalencias';
--   (prosecdef debe ser false = SECURITY INVOKER)
--
-- REVERTIR:
-- DROP FUNCTION IF EXISTS public.sie_guardar_equivalencias(jsonb);

-- ================= 135-asesor-datos-libreta-rude-sie.sql =================
-- 135-asesor-datos-libreta-rude-sie.sql
-- Vínculo con el SIE, etapa 2: la función del asesor entrega también
--   · estudiantes[].rude
--   · materias[].codigo_sie, nombre_sie, orden_sie, sie_desde, sie_hasta (de sie_equivalencias + sie_catalogo)
-- Base: definición EN VIVO de asesor_datos_libreta (consultada el 8-dic-2026, igual a la migración 102).
-- Solo se AGREGAN claves al JSON; las existentes no cambian (libretas y panel siguen igual).
-- Mismos controles: asesor activo del curso y todo filtrado por mi_colegio_id().
-- Idempotente (create or replace).

BEGIN;

CREATE OR REPLACE FUNCTION public.asesor_datos_libreta(p_curso_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
  v_nivel  text;
  v_grado  integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  IF NOT public.es_asesor_activo_curso(p_curso_id) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT c.nivel, COALESCE(NULLIF(regexp_replace(c.grado::text, '\D', '', 'g'), '')::int, 0)
    INTO v_nivel, v_grado
  FROM public.cursos c
  WHERE c.id = p_curso_id AND c.colegio_id = public.mi_colegio_id();

  SELECT jsonb_build_object(
    'curso', (
      SELECT jsonb_build_object(
        'id', c.id,
        'nombre_completo', c.nombre_completo,
        'nivel', c.nivel,
        'grado', c.grado
      )
      FROM public.cursos c
      WHERE c.id = p_curso_id AND c.colegio_id = public.mi_colegio_id()
    ),
    'colegio', (
      SELECT jsonb_build_object(
        'nombre', col.nombre,
        'director_nombre', col.director_nombre
      )
      FROM public.colegios col
      WHERE col.id = public.mi_colegio_id()
    ),
    'estudiantes', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'carnet', e.carnet,
          'rude', e.rude,
          'nombre_completo', u.nombre_completo
        )
        ORDER BY u.nombre_completo
      )
      FROM public.estudiantes e
      JOIN public.usuarios u ON u.id = e.id
      WHERE e.curso_id = p_curso_id
        AND e.colegio_id = public.mi_colegio_id()
        AND e.estado = 'activo'
        AND u.activo = true
    ), '[]'::jsonb),
    'materias', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', m.id,
          'nombre', m.nombre,
          'campo_saberes', m.campo_saberes,
          'es_tecnica', m.es_tecnica,
          'aplica_desde', m.aplica_desde,
          'nivel', m.nivel,
          'codigo_sie', k.codigo,
          'nombre_sie', k.nombre_oficial,
          'orden_sie', k.orden_sie,
          'sie_desde', k.grado_desde,
          'sie_hasta', k.grado_hasta
        )
        ORDER BY m.nombre
      )
      FROM public.materias m
      JOIN public.cursos c ON c.id = p_curso_id
      LEFT JOIN public.sie_equivalencias eq
             ON eq.materia_id = m.id AND eq.colegio_id = public.mi_colegio_id()
      LEFT JOIN public.sie_catalogo k ON k.codigo = eq.codigo AND k.activo
      WHERE m.activo = true
        AND m.colegio_id = public.mi_colegio_id()
        AND (m.nivel = c.nivel OR m.nivel = 'Ambos')
    ), '[]'::jsonb),
    'notas', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'estudiante_id', nf.estudiante_id,
          'materia_id', nf.materia_id,
          'trimestre', nf.trimestre,
          'nota_final', nf.nota_final
        )
      )
      FROM public.notas_finales nf
      WHERE nf.curso_id = p_curso_id
        AND nf.colegio_id = public.mi_colegio_id()
        AND EXISTS (SELECT 1 FROM public.estudiantes es JOIN public.usuarios us ON us.id = es.id
                    WHERE es.id = nf.estudiante_id AND es.estado = 'activo' AND us.activo = true)
        AND (
          NOT EXISTS (SELECT 1 FROM public.materias mt
                      WHERE mt.id = nf.materia_id AND mt.es_tecnica IS TRUE)
          OR (
            v_nivel = 'Secundaria' AND v_grado >= 4
            AND EXISTS (
              SELECT 1
              FROM public.inscripciones_tecnicas it
              JOIN public.materias mt ON mt.id = it.materia_id
              WHERE it.estudiante_id = nf.estudiante_id
                AND it.materia_id    = nf.materia_id
                AND it.activo = true
                AND v_grado >= COALESCE(NULLIF(
                      NULLIF(regexp_replace(COALESCE(mt.aplica_desde, '4'), '\D', '', 'g'), '')::int,
                      0), 4)
            )
          )
        )
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN COALESCE(v_result, '{}'::jsonb);
END;
$function$;

COMMIT;

-- VERIFICACIÓN (solo lectura): la función contiene las nuevas claves
-- select position('codigo_sie' in pg_get_functiondef('public.asesor_datos_libreta(uuid)'::regprocedure)) > 0 as tiene_sie,
--        position('''rude''' in pg_get_functiondef('public.asesor_datos_libreta(uuid)'::regprocedure)) > 0 as tiene_rude;
--
-- REVERTIR: volver a ejecutar la definición de la migración 102 (asesor_datos_libreta).

-- ================= 136-sie-equivalencia-automatica-materias.sql =================
-- 136-sie-equivalencia-automatica-materias.sql
-- Vínculo con el SIE: los colegios nuevos nacen con sus códigos SIE sugeridos.
--
-- Trigger AFTER INSERT en materias: si el nombre de la materia coincide (sin mayúsculas ni espacios
-- extremos) con un área oficial del catálogo SIE del mismo nivel, crea la equivalencia como 'sugerido'.
-- Las especialidades técnicas de Secundaria (es_tecnica) se sugieren con 1039.
-- Cubre: colegio nuevo (copiar_config_colegio_base copia las materias de la plantilla) y
-- cualquier materia que un director cree después. El director solo confirma en Configuración.
--
-- SEGURIDAD: NUNCA bloquea la creación de la materia. Si no hay coincidencia, si el código ya
-- está usado en ese colegio o si ocurre cualquier error, la materia se crea igual sin vínculo.
-- No modifica copiar_config_colegio_base (verificada en vivo el 8-dic-2026; no había triggers en materias).
-- Idempotente.

BEGIN;

CREATE OR REPLACE FUNCTION public.sie_sugerir_equivalencia()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  v_codigo text;
BEGIN
  IF NEW.colegio_id IS NULL OR NOT NEW.activo THEN
    RETURN NEW;
  END IF;

  IF NEW.nivel = 'Secundaria' AND NEW.es_tecnica THEN
    v_codigo := '1039';
  ELSE
    SELECT k.codigo INTO v_codigo
      FROM public.sie_catalogo k
     WHERE k.activo AND k.nivel = NEW.nivel
       AND lower(trim(k.nombre_oficial)) = lower(trim(NEW.nombre))
     LIMIT 1;
  END IF;
  IF v_codigo IS NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    INSERT INTO public.sie_equivalencias (colegio_id, materia_id, codigo, estado)
    SELECT NEW.colegio_id, NEW.id, v_codigo, 'sugerido'
     WHERE NOT EXISTS (SELECT 1 FROM public.sie_equivalencias e WHERE e.materia_id = NEW.id)
       AND (v_codigo = '1039' OR NOT EXISTS (
             SELECT 1 FROM public.sie_equivalencias e
              WHERE e.colegio_id = NEW.colegio_id AND e.codigo = v_codigo));
  EXCEPTION WHEN OTHERS THEN
    NULL;  -- nunca impedir la creación de la materia
  END;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.sie_sugerir_equivalencia() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sie_sugerir_equivalencia ON public.materias;
CREATE TRIGGER trg_sie_sugerir_equivalencia
  AFTER INSERT ON public.materias
  FOR EACH ROW EXECUTE FUNCTION public.sie_sugerir_equivalencia();

COMMIT;

-- VERIFICACIÓN (solo lectura):
-- select tgname from pg_trigger where tgrelid='public.materias'::regclass and not tgisinternal;
--   (debe aparecer trg_sie_sugerir_equivalencia)
--
-- REVERTIR:
-- DROP TRIGGER IF EXISTS trg_sie_sugerir_equivalencia ON public.materias;
-- DROP FUNCTION IF EXISTS public.sie_sugerir_equivalencia();

-- ================= 137-director-datos-sie.sql =================
-- 137-director-datos-sie.sql
-- Vínculo con el SIE: datos para "Exportar para el SIE" del DIRECTOR (todo el colegio, un trimestre).
-- Devuelve cursos, estudiantes activos (con RUDE), materias con su código SIE, notas finales del
-- trimestre e inscripciones técnicas activas. SOLO del colegio del director (mi_colegio_id()).
-- Mismas tablas y filtros que la función en vivo asesor_datos_libreta (estado 'activo', usuario activo).
-- Solo lectura. Idempotente.

BEGIN;

CREATE OR REPLACE FUNCTION public.director_datos_sie(p_trimestre integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_col uuid := public.mi_colegio_id();
BEGIN
  IF auth.uid() IS NULL OR v_col IS NULL OR NOT public.es_director() THEN
    RAISE EXCEPTION 'Solo el director del colegio puede exportar para el SIE';
  END IF;
  IF p_trimestre IS NULL OR p_trimestre < 1 OR p_trimestre > 4 THEN
    RAISE EXCEPTION 'Trimestre no válido';
  END IF;

  RETURN jsonb_build_object(
    'cursos', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre_completo, 'nivel', c.nivel,
                                          'grado', c.grado, 'paralelo', c.paralelo)
                       ORDER BY c.nivel, c.grado, c.paralelo)
        FROM public.cursos c WHERE c.colegio_id = v_col AND c.activo), '[]'::jsonb),
    'estudiantes', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', e.id, 'curso_id', e.curso_id, 'nombre_completo', u.nombre_completo,
                                          'carnet', e.carnet, 'rude', e.rude) ORDER BY u.nombre_completo)
        FROM public.estudiantes e JOIN public.usuarios u ON u.id = e.id
       WHERE e.colegio_id = v_col AND e.estado = 'activo' AND u.activo = true), '[]'::jsonb),
    'materias', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.nombre, 'nivel', m.nivel, 'es_tecnica', m.es_tecnica,
                                          'codigo_sie', k.codigo, 'nombre_sie', k.nombre_oficial, 'orden_sie', k.orden_sie,
                                          'sie_desde', k.grado_desde, 'sie_hasta', k.grado_hasta))
        FROM public.materias m
        LEFT JOIN public.sie_equivalencias eq ON eq.materia_id = m.id AND eq.colegio_id = v_col
        LEFT JOIN public.sie_catalogo k ON k.codigo = eq.codigo AND k.activo
       WHERE m.colegio_id = v_col AND m.activo), '[]'::jsonb),
    'notas', COALESCE((
      SELECT jsonb_agg(jsonb_build_array(nf.estudiante_id, nf.materia_id, nf.nota_final))
        FROM public.notas_finales nf
       WHERE nf.colegio_id = v_col AND nf.trimestre = p_trimestre AND nf.nota_final IS NOT NULL), '[]'::jsonb),
    'tecnicas', COALESCE((
      SELECT jsonb_agg(jsonb_build_array(it.estudiante_id, it.materia_id))
        FROM public.inscripciones_tecnicas it
        JOIN public.materias mt ON mt.id = it.materia_id AND mt.colegio_id = v_col
       WHERE it.activo = true), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION public.director_datos_sie(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.director_datos_sie(integer) TO authenticated;

COMMIT;

-- VERIFICACIÓN (solo lectura): existe y es SECURITY DEFINER con candado de director
-- select proname, prosecdef from pg_proc where proname = 'director_datos_sie';
--
-- REVERTIR:
-- DROP FUNCTION IF EXISTS public.director_datos_sie(integer);

-- ================= 138-director-datos-sie-sin-ceros-vacios.sql =================
-- 138-director-datos-sie-sin-ceros-vacios.sql
-- Corrige la 137: notas_finales devuelve 0 cuando una materia NO tiene nada calificado en el trimestre.
-- Ese 0 no es una nota: ahora solo se entregan notas con al menos una calificación real
-- (nota de una actividad hacer/saber, o SER/DECIDIR registrado), igual que el panel del asesor,
-- que marca esas materias como "Sin notas". Así el Excel dice "sin nota en ..." y no "0".
-- (Encabezado original de la 137:)
-- 137-director-datos-sie.sql
-- Vínculo con el SIE: datos para "Exportar para el SIE" del DIRECTOR (todo el colegio, un trimestre).
-- Devuelve cursos, estudiantes activos (con RUDE), materias con su código SIE, notas finales del
-- trimestre e inscripciones técnicas activas. SOLO del colegio del director (mi_colegio_id()).
-- Mismas tablas y filtros que la función en vivo asesor_datos_libreta (estado 'activo', usuario activo).
-- Solo lectura. Idempotente.

BEGIN;

CREATE OR REPLACE FUNCTION public.director_datos_sie(p_trimestre integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_col uuid := public.mi_colegio_id();
BEGIN
  IF auth.uid() IS NULL OR v_col IS NULL OR NOT public.es_director() THEN
    RAISE EXCEPTION 'Solo el director del colegio puede exportar para el SIE';
  END IF;
  IF p_trimestre IS NULL OR p_trimestre < 1 OR p_trimestre > 4 THEN
    RAISE EXCEPTION 'Trimestre no válido';
  END IF;

  RETURN jsonb_build_object(
    'cursos', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre_completo, 'nivel', c.nivel,
                                          'grado', c.grado, 'paralelo', c.paralelo)
                       ORDER BY c.nivel, c.grado, c.paralelo)
        FROM public.cursos c WHERE c.colegio_id = v_col AND c.activo), '[]'::jsonb),
    'estudiantes', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', e.id, 'curso_id', e.curso_id, 'nombre_completo', u.nombre_completo,
                                          'carnet', e.carnet, 'rude', e.rude) ORDER BY u.nombre_completo)
        FROM public.estudiantes e JOIN public.usuarios u ON u.id = e.id
       WHERE e.colegio_id = v_col AND e.estado = 'activo' AND u.activo = true), '[]'::jsonb),
    'materias', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', m.id, 'nombre', m.nombre, 'nivel', m.nivel, 'es_tecnica', m.es_tecnica,
                                          'codigo_sie', k.codigo, 'nombre_sie', k.nombre_oficial, 'orden_sie', k.orden_sie,
                                          'sie_desde', k.grado_desde, 'sie_hasta', k.grado_hasta))
        FROM public.materias m
        LEFT JOIN public.sie_equivalencias eq ON eq.materia_id = m.id AND eq.colegio_id = v_col
        LEFT JOIN public.sie_catalogo k ON k.codigo = eq.codigo AND k.activo
       WHERE m.colegio_id = v_col AND m.activo), '[]'::jsonb),
    'notas', COALESCE((
      SELECT jsonb_agg(jsonb_build_array(nf.estudiante_id, nf.materia_id, nf.nota_final))
        FROM public.notas_finales nf
       WHERE nf.colegio_id = v_col AND nf.trimestre = p_trimestre AND nf.nota_final IS NOT NULL
         AND (EXISTS (SELECT 1 FROM public.notas n JOIN public.actividades a ON a.id = n.actividad_id
                       WHERE n.estudiante_id = nf.estudiante_id AND a.materia_id = nf.materia_id
                         AND a.trimestre = nf.trimestre AND a.tipo IN ('hacer','saber'))
              OR EXISTS (SELECT 1 FROM public.calificaciones c
                          WHERE c.estudiante_id = nf.estudiante_id AND c.materia_id = nf.materia_id
                            AND c.trimestre = nf.trimestre
                            AND (c.nota_ser IS NOT NULL OR c.nota_decidir IS NOT NULL)))), '[]'::jsonb),
    'tecnicas', COALESCE((
      SELECT jsonb_agg(jsonb_build_array(it.estudiante_id, it.materia_id))
        FROM public.inscripciones_tecnicas it
        JOIN public.materias mt ON mt.id = it.materia_id AND mt.colegio_id = v_col
       WHERE it.activo = true), '[]'::jsonb)
  );
END $$;

REVOKE ALL ON FUNCTION public.director_datos_sie(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.director_datos_sie(integer) TO authenticated;

COMMIT;

-- VERIFICACIÓN (solo lectura): existe y es SECURITY DEFINER con candado de director
-- select proname, prosecdef from pg_proc where proname = 'director_datos_sie';
--
-- REVERTIR:
-- volver a ejecutar 137-director-datos-sie.sql
