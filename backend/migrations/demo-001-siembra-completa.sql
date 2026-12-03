-- ============================================================
-- demo-001 — Siembra completa de las cuentas de prueba (SOLO base del DEMO, nfaohosqwbebicqucxcz)
-- 4 cursos (3° a 6° A) x 15 estudiantes, 4 profesores, 8 materias por curso, asesor por curso,
-- 29 tutores más el de acceso (hermanos, vía colegio y web), licencias con QR (línea, ventanilla, anulada),
-- pagos con método, recibos con QR, 2 cierres de caja, conciliación bancaria, inscripciones.
-- La Edge Function demo-admin no cambia. Afecta solo a demos creados o reiniciados después.
-- Revertir: volver a aplicar las versiones anteriores de las 3 funciones.
-- ============================================================
BEGIN;

-- ── 1. Personas de ejemplo (misma firma) ──
CREATE OR REPLACE FUNCTION public.demo_personas()
RETURNS TABLE(clave text, rol text, nombre text, etiqueta text, mostrar boolean, orden integer, grado integer)
LANGUAGE sql IMMUTABLE
AS $f$
  WITH ap AS (SELECT ARRAY['Añez','Justiniano','Saucedo','Montaño','Ribera','Chávez','Vaca','Roca','Suárez','Gutiérrez',
                           'Mendoza','Arteaga','Céspedes','Flores','Paz','Rivero','Antelo','Melgar','Cuéllar','Peña',
                           'Salvatierra','Ortiz','Rojas','Vargas','Durán','Moreno','Aguilera','Parada']::text[] AS a),
       nom AS (SELECT ARRAY['Valeria','Thiago','Camila','Benjamín','Sofía','Matías','Daniela','Nicolás','Fernanda','Gabriel',
                            'Antonella','Samuel','Renata','Emiliano','Paula','Adrián','Juliana','Lucas','Abigail','Rodrigo',
                            'Micaela','Leonardo','Ximena','Alejandro','Natalia','Bruno','Luciana','Esteban','Mariana','Joel']::text[] AS n),
       pad AS (SELECT ARRAY['Carlos','Luis','Fernando','Miguel','Javier','Ricardo','Hugo','Óscar','Raúl','Marco',
                            'Edwin','Germán','Rubén','Wilfredo','Alberto']::text[] AS h,
                      ARRAY['María','Carmen','Rosa','Patricia','Silvia','Lorena','Claudia','Mónica','Verónica','Elizabeth',
                            'Sandra','Teresa','Ruth','Gladys','Norma']::text[] AS m)
  SELECT * FROM (VALUES
    ('director',   'director',   'Patricia Salvatierra Méndez', 'Director',               true,  1, NULL::int),
    ('profesor1',  'profesor',   'Jorge Melgar Suárez',         'Profesor de Matemática', true,  2, NULL),
    ('profesor2',  'profesor',   'Ana María Cuéllar Roca',      'Profesora de Lenguaje',  true,  3, NULL),
    ('secretaria', 'secretaria', 'Gabriela Ortiz Vaca',         'Secretaría',             true,  4, NULL),
    ('regente',    'regente',    'Marcelo Antelo Rivero',       'Regente',                true,  5, NULL),
    ('tutor',      'tutor',      'Roberto Rojas Paz',           'Padre de familia',       true,  6, NULL),
    ('est01',      'estudiante', 'Rojas Vaca Camila',           'Estudiante',             true,  7, 5),
    ('est02',      'estudiante', 'Suárez Justiniano Mateo',     'Estudiante',             false, 8, 5),
    ('est03',      'estudiante', 'Gutiérrez Añez Valentina',    'Estudiante',             false, 9, 5),
    ('est04',      'estudiante', 'Peña Cuéllar Santiago',       'Estudiante',             false, 10, 5),
    ('est05',      'estudiante', 'Mendoza Saucedo Luciana',     'Estudiante',             false, 11, 5),
    ('est06',      'estudiante', 'Rojas Vaca Sebastián',        'Estudiante',             false, 12, 6),
    ('est07',      'estudiante', 'Vargas Chávez Isabella',      'Estudiante',             false, 13, 6),
    ('est08',      'estudiante', 'Flores Ribera Diego',         'Estudiante',             false, 14, 6),
    ('est09',      'estudiante', 'Arteaga Montaño Mariana',     'Estudiante',             false, 15, 6),
    ('est10',      'estudiante', 'Céspedes Paz Joaquín',        'Estudiante',             false, 16, 6),
    ('profesor3',  'profesor',   'Lucía Aguilera Parada',       'Profesora de Biología',  false, 17, NULL),
    ('profesor4',  'profesor',   'Daniel Moreno Durán',         'Profesor de Educación Física', false, 18, NULL)
  ) f(clave, rol, nombre, etiqueta, mostrar, orden, grado)
  UNION ALL
  SELECT 'est' || lpad(g::text, 2, '0'), 'estudiante',
         ap.a[1 + (g * 7) % 28] || ' ' || ap.a[1 + (g * 11 + 3) % 28] || ' ' || nom.n[1 + (g * 13) % 30],
         'Estudiante', false, g + 8,
         CASE WHEN g <= 25 THEN 3 WHEN g <= 40 THEN 4 WHEN g <= 50 THEN 5 ELSE 6 END
    FROM generate_series(11, 60) g, ap, nom
  UNION ALL
  -- Tutores: nombre provisional; demo_sembrar pone el primer apellido del hijo. g par = padre, impar = madre
  SELECT 'tut' || lpad(g::text, 2, '0'), 'tutor',
         CASE WHEN g % 2 = 0 THEN pad.h[1 + (g / 2) % 15] ELSE pad.m[1 + (g / 2) % 15] END
           || ' ' || ap.a[1 + (g * 5) % 28] || ' ' || ap.a[1 + (g * 9 + 4) % 28],
         'Padre de familia', false, g + 67, NULL
    FROM generate_series(2, 30) g, ap, pad;
$f$;

-- ── 2. Colegio demo: 4 cursos (resto igual que antes) ──
CREATE OR REPLACE FUNCTION public.demo_crear_colegio(p_nombre text, p_contacto text, p_desde date, p_hasta date, p_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_plantilla uuid; v_colegio uuid; v_slug text; v_gestion uuid;
  v_anio int := extract(year FROM current_date)::int;
  v_trim int := public.demo_trimestre_de(current_date);
  v_cat record; v_cat_nueva uuid;
  v_sigla text;
BEGIN
  IF coalesce(btrim(p_nombre), '') = '' THEN RAISE EXCEPTION 'El nombre del colegio es obligatorio'; END IF;
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta < p_desde THEN RAISE EXCEPTION 'Fechas de vigencia inválidas'; END IF;

  SELECT id INTO v_plantilla FROM public.colegios WHERE es_plantilla LIMIT 1;
  IF v_plantilla IS NULL THEN RAISE EXCEPTION 'Falta el colegio plantilla'; END IF;

  IF p_slug IS NOT NULL AND p_slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'
     AND NOT EXISTS (SELECT 1 FROM public.colegios WHERE demo_slug = p_slug) THEN
    v_slug := p_slug;
  ELSE
    v_slug := public.demo_generar_slug(p_nombre);
  END IF;
  v_sigla := upper(left(regexp_replace(
               (SELECT string_agg(left(w, 1), '') FROM regexp_split_to_table(btrim(p_nombre), '\s+') w
                WHERE length(w) > 2), '[^A-Za-zÁÉÍÓÚÑ]', '', 'g'), 4));

  INSERT INTO public.colegios (nombre, sigla, municipio, departamento, activo, plan, finanzas_habilitado,
                               color_primario, color_secundario,
                               es_demo, demo_slug, demo_desde, demo_hasta, demo_contacto, demo_creado_en)
  VALUES (btrim(p_nombre), nullif(v_sigla, ''), 'Santa Cruz de la Sierra', 'Santa Cruz', true, 'avanzado', true,
          '#1d4ed8', '#ffffff',
          true, v_slug, p_desde, p_hasta, nullif(btrim(coalesce(p_contacto, '')), ''), now())
  RETURNING id INTO v_colegio;

  -- Cursos del demo: 3° a 6° de secundaria, paralelo A
  INSERT INTO public.cursos (colegio_id, nivel, grado, paralelo) VALUES
    (v_colegio, 'Secundaria', 3, 'A'),
    (v_colegio, 'Secundaria', 4, 'A'),
    (v_colegio, 'Secundaria', 5, 'A'),
    (v_colegio, 'Secundaria', 6, 'A');

  INSERT INTO public.materias (nombre, nivel, campo_saberes, es_tecnica, aplica_desde, activo, colegio_id)
  SELECT nombre, nivel, campo_saberes, es_tecnica, aplica_desde, activo, v_colegio
  FROM public.materias WHERE colegio_id = v_plantilla AND nivel IN ('Secundaria', 'Ambos');

  INSERT INTO public.config_gestion (año, estado, cantidad_periodos, nombre_periodo, nota_minima_aprobacion,
    escala_maxima, etiqueta_aprobado, etiqueta_reprobado, bloqueada, trimestre_activo,
    usa_carreras_tecnicas, permite_entrega_tareas, usa_porteria, porteria_max_salidas, colegio_id)
  SELECT v_anio, 'activo', cantidad_periodos, nombre_periodo, nota_minima_aprobacion,
    escala_maxima, etiqueta_aprobado, etiqueta_reprobado, false, v_trim,
    false, true, true, porteria_max_salidas, v_colegio
  FROM public.config_gestion WHERE colegio_id = v_plantilla ORDER BY año DESC LIMIT 1
  RETURNING id INTO v_gestion;

  INSERT INTO public.config_dimensiones (gestion_id, año, codigo, nombre_display, descripcion, peso_maximo, tipo, orden, activo, colegio_id)
  SELECT v_gestion, v_anio, codigo, nombre_display, descripcion, peso_maximo, tipo, orden, activo, v_colegio
  FROM public.config_dimensiones WHERE colegio_id = v_plantilla;

  INSERT INTO public.config_escala_ser (año, valor_numerico, etiqueta, color, orden, colegio_id)
  SELECT v_anio, valor_numerico, etiqueta, color, orden, v_colegio
  FROM public.config_escala_ser WHERE colegio_id = v_plantilla;

  FOR v_cat IN SELECT * FROM public.config_categorias_ser WHERE colegio_id = v_plantilla ORDER BY orden LOOP
    INSERT INTO public.config_categorias_ser (año, nombre, orden, activo, colegio_id)
    VALUES (v_anio, v_cat.nombre, v_cat.orden, v_cat.activo, v_colegio)
    RETURNING id INTO v_cat_nueva;
    INSERT INTO public.config_subcriterios_ser (categoria_id, año, texto, descripcion, orden, activo, colegio_id)
    SELECT v_cat_nueva, v_anio, texto, descripcion, orden, activo, v_colegio
    FROM public.config_subcriterios_ser WHERE categoria_id = v_cat.id;
  END LOOP;

  INSERT INTO public.config_preguntas_docente (año, texto, escala_min, escala_max, orden, activo, colegio_id)
  SELECT v_anio, texto, escala_min, escala_max, orden, activo, v_colegio
  FROM public.config_preguntas_docente WHERE colegio_id = v_plantilla;

  INSERT INTO public.config_notificaciones (tipo, nombre_display, plantilla, umbral_faltas, activo, colegio_id)
  SELECT tipo, nombre_display, plantilla, umbral_faltas, activo, v_colegio
  FROM public.config_notificaciones WHERE colegio_id = v_plantilla;

  INSERT INTO public.porteria_horarios (colegio_id, turno, nivel, hora_entrada, tolerancia_min, hora_salida)
  VALUES (v_colegio, 'manana', 'Secundaria', '07:30', 10, '12:30');

  INSERT INTO public.config_mensualidad (colegio_id, gestion_id, año, nivel, mes, monto_bs)
  SELECT v_colegio, v_gestion, v_anio, 'Secundaria', m, 250 FROM generate_series(2, 11) m;

  RETURN jsonb_build_object('colegio_id', v_colegio, 'slug', v_slug);
END $function$;

-- ── 3. Siembra ──
CREATE OR REPLACE FUNCTION public.demo_sembrar(p_colegio uuid, p_usuarios jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_anio int := extract(year FROM current_date)::int;
  v_trim int := public.demo_trimestre_de(current_date);
  v_c3 uuid; v_c4 uuid; v_c5 uuid; v_c6 uuid;
  v_dir uuid := (p_usuarios->>'director')::uuid;
  v_p1  uuid := (p_usuarios->>'profesor1')::uuid;
  v_p2  uuid := (p_usuarios->>'profesor2')::uuid;
  v_p3  uuid := (p_usuarios->>'profesor3')::uuid;
  v_p4  uuid := (p_usuarios->>'profesor4')::uuid;
  v_sec uuid := (p_usuarios->>'secretaria')::uuid;
  v_reg uuid := (p_usuarios->>'regente')::uuid;
  v_tut uuid := (p_usuarios->>'tutor')::uuid;
  v_est01 uuid := (p_usuarios->>'est01')::uuid;
  v_est06 uuid := (p_usuarios->>'est06')::uuid;
  v_est08 uuid := (p_usuarios->>'est08')::uuid;
  v_riesgo uuid[] := ARRAY[(p_usuarios->>'est04')::uuid, (p_usuarios->>'est17')::uuid,
                           (p_usuarios->>'est33')::uuid, (p_usuarios->>'est55')::uuid];
  -- Excelencia (promedio >= 95): uno por curso, incluida Camila (estudiante con acceso)
  v_excel uuid[] := ARRAY[(p_usuarios->>'est01')::uuid, (p_usuarios->>'est12')::uuid,
                          (p_usuarios->>'est30')::uuid, (p_usuarios->>'est52')::uuid];
  v_mat uuid; v_fis uuid; v_len uuid; v_soc uuid; v_bio uuid; v_qui uuid; v_efi uuid; v_ing uuid;
  p record; a record; e record;
  v_act uuid; v_com uuid; v_id uuid;
  v_dias date[]; v_d date; v_n_dias int; i int; t int; k int;
  v_inicio date; v_base numeric; v_valor numeric;
  v_hoy date := current_date;
  v_mes_actual int := extract(month FROM current_date)::int;
  v_ultimo_mes int := LEAST(11, GREATEST(2, extract(month FROM current_date)::int));
  -- tutores
  v_tutores uuid[]; v_ti int := 0; v_prev_tut uuid; v_prev_ap text; v_prev_n int := 0;
  v_via text; v_par text; v_tn int;
  -- licencias
  v_motivos text[] := ARRAY['salud','viaje','emergencia','academico','otro'];
  -- recibos y caja
  v_seq int; v_fecha date; v_rec uuid; v_tot jsonb; v_esp numeric(10,2);
  -- conciliación
  v_perfil uuid; v_nconc int; v_mconc numeric(12,2); v_pago uuid;
  -- inscripciones
  v_docs uuid[];
  v_met text;
  v_comprobante text := 'data:image/svg+xml;utf8,' ||
    '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22360%22 height=%22480%22%3E' ||
    '%3Crect width=%22100%25%22 height=%22100%25%22 fill=%22%23f8fafc%22/%3E' ||
    '%3Ctext x=%2250%25%22 y=%2240%25%22 font-family=%22Arial%22 font-size=%2222%22 text-anchor=%22middle%22 fill=%22%23334155%22%3EComprobante de ejemplo%3C/text%3E' ||
    '%3Ctext x=%2250%25%22 y=%2250%25%22 font-family=%22Arial%22 font-size=%2216%22 text-anchor=%22middle%22 fill=%22%2364748b%22%3ECuenta de prueba%3C/text%3E%3C/svg%3E';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.colegios WHERE id = p_colegio AND es_demo) THEN
    RAISE EXCEPTION 'Colegio demo no encontrado';
  END IF;

  PERFORM setseed(0.42);

  SELECT id INTO v_c3 FROM public.cursos WHERE colegio_id = p_colegio AND grado = 3;
  SELECT id INTO v_c4 FROM public.cursos WHERE colegio_id = p_colegio AND grado = 4;
  SELECT id INTO v_c5 FROM public.cursos WHERE colegio_id = p_colegio AND grado = 5;
  SELECT id INTO v_c6 FROM public.cursos WHERE colegio_id = p_colegio AND grado = 6;
  IF v_c3 IS NULL OR v_c4 IS NULL OR v_c5 IS NULL OR v_c6 IS NULL THEN RAISE EXCEPTION 'Faltan los cursos del demo'; END IF;

  SELECT id INTO v_mat FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Matemática' AND nivel = 'Secundaria';
  SELECT id INTO v_fis FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Ciencias Naturales: Física';
  SELECT id INTO v_len FROM public.materias WHERE colegio_id = p_colegio AND nombre LIKE 'Comunicación y Lenguajes%' AND nivel = 'Secundaria';
  SELECT id INTO v_soc FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Ciencias Sociales' AND nivel = 'Secundaria';
  SELECT id INTO v_bio FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Ciencias Naturales: Biología - Geografía';
  SELECT id INTO v_qui FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Ciencias Naturales: Química';
  SELECT id INTO v_efi FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Educación Física y Deportes';
  SELECT id INTO v_ing FROM public.materias WHERE colegio_id = p_colegio AND nombre = 'Lengua Extranjera';
  IF v_mat IS NULL OR v_fis IS NULL OR v_len IS NULL OR v_soc IS NULL
     OR v_bio IS NULL OR v_qui IS NULL OR v_efi IS NULL OR v_ing IS NULL THEN
    RAISE EXCEPTION 'Faltan materias de la plantilla';
  END IF;

  -- Usuarios: rol, nombre y colegio
  FOR p IN SELECT * FROM public.demo_personas() LOOP
    IF p_usuarios->>p.clave IS NULL THEN RAISE EXCEPTION 'Falta el usuario %', p.clave; END IF;
    UPDATE public.usuarios
       SET rol = p.rol, nombre_completo = p.nombre, colegio_id = p_colegio, activo = true,
           telefono = CASE WHEN p.rol IN ('tutor', 'director', 'secretaria') THEN '7' || lpad((6000000 + p.orden * 1373)::text, 7, '0') END
     WHERE id = (p_usuarios->>p.clave)::uuid;
    IF NOT FOUND THEN RAISE EXCEPTION 'No existe el perfil del usuario %', p.clave; END IF;
  END LOOP;

  -- Estudiantes (15 por curso)
  FOR p IN SELECT * FROM public.demo_personas() WHERE rol = 'estudiante' ORDER BY orden LOOP
    INSERT INTO public.estudiantes (id, carnet, curso_id, colegio_id, fecha_nacimiento, estado)
    VALUES ((p_usuarios->>p.clave)::uuid,
            'D' || upper(left(replace(p_colegio::text, '-', ''), 6)) || lpad(p.orden::text, 3, '0'),
            CASE p.grado WHEN 3 THEN v_c3 WHEN 4 THEN v_c4 WHEN 5 THEN v_c5 ELSE v_c6 END,
            p_colegio,
            make_date(v_anio - (p.grado + 11), 1 + (p.orden % 12), 1 + (p.orden * 3) % 27),
            'activo');
  END LOOP;

  -- Padre con acceso: hijos Camila (5°) y Sebastián (6°)
  INSERT INTO public.tutores_familia (id, colegio_id, carnet, telefono, via)
  VALUES (v_tut, p_colegio, '7' || lpad((abs(hashtext(p_colegio::text)) % 900000)::text, 6, '0'), '76012345', 'web')
  ON CONFLICT (id) DO UPDATE SET colegio_id = EXCLUDED.colegio_id, carnet = EXCLUDED.carnet,
    telefono = EXCLUDED.telefono, via = EXCLUDED.via;
  INSERT INTO public.tutor_estudiante (tutor_id, estudiante_id, parentesco, activo) VALUES
    (v_tut, v_est01, 'padre', true),
    (v_tut, v_est06, 'padre', true);
  INSERT INTO public.tutor_verificacion (tutor_id, parentesco, estado, revisado_por, revisado_en)
  VALUES (v_tut, 'padre', 'revisado', v_dir, now());

  -- Demás tutores: hermanos (mismo primer apellido) comparten tutor; mitad registrados en el colegio, mitad por la web
  SELECT array_agg((p_usuarios->>x.clave)::uuid ORDER BY x.orden) INTO v_tutores
    FROM public.demo_personas() x WHERE x.clave ~ '^tut[0-9]{2}$';

  FOR e IN
    SELECT es.id, split_part(u.nombre_completo, ' ', 1) AS ap
      FROM public.estudiantes es JOIN public.usuarios u ON u.id = es.id
     WHERE es.colegio_id = p_colegio AND es.id NOT IN (v_est01, v_est06)
     ORDER BY u.nombre_completo
  LOOP
    IF v_prev_tut IS NOT NULL AND e.ap = v_prev_ap AND v_prev_n = 1 THEN
      INSERT INTO public.tutor_estudiante (tutor_id, estudiante_id, parentesco, activo, registrado_por)
      VALUES (v_prev_tut, e.id, v_par, true, CASE WHEN v_via = 'colegio' THEN v_sec END);
      v_prev_n := 2;
      CONTINUE;
    END IF;
    v_ti := v_ti + 1;
    EXIT WHEN v_ti > coalesce(array_length(v_tutores, 1), 0);
    v_prev_tut := v_tutores[v_ti]; v_prev_ap := e.ap; v_prev_n := 1;
    v_tn  := v_ti + 1;                                   -- número de la clave tutNN
    v_par := CASE WHEN v_tn % 2 = 0 THEN 'padre' ELSE 'madre' END;
    v_via := CASE WHEN v_ti % 2 = 1 THEN 'colegio' ELSE 'web' END;

    UPDATE public.usuarios
       SET nombre_completo = split_part(nombre_completo, ' ', 1) || ' ' || e.ap || ' ' || split_part(nombre_completo, ' ', 3)
     WHERE id = v_prev_tut;

    INSERT INTO public.tutores_familia (id, colegio_id, carnet, telefono, via, registrado_por, credencial_pendiente,
                                        credencial_generada_en, credencial_generada_por)
    VALUES (v_prev_tut, p_colegio,
            CASE WHEN v_via = 'web' AND v_ti IN (4, 8, 12) THEN NULL
                 ELSE (4000000 + (abs(hashtext(p_colegio::text)) % 500000) + v_ti * 1013)::text END,
            '7' || lpad((1000000 + v_ti * 30071)::text, 7, '0'),
            v_via,
            CASE WHEN v_via = 'colegio' THEN v_sec END,
            (v_via = 'colegio' AND v_ti % 4 = 1),
            CASE WHEN v_via = 'colegio' AND v_ti % 4 <> 1 THEN now() - interval '5 days' END,
            CASE WHEN v_via = 'colegio' AND v_ti % 4 <> 1 THEN v_sec END)
    ON CONFLICT (id) DO UPDATE SET colegio_id = EXCLUDED.colegio_id, carnet = EXCLUDED.carnet,
      telefono = EXCLUDED.telefono, via = EXCLUDED.via, registrado_por = EXCLUDED.registrado_por,
      credencial_pendiente = EXCLUDED.credencial_pendiente,
      credencial_generada_en = EXCLUDED.credencial_generada_en,
      credencial_generada_por = EXCLUDED.credencial_generada_por;

    INSERT INTO public.tutor_estudiante (tutor_id, estudiante_id, parentesco, activo, registrado_por)
    VALUES (v_prev_tut, e.id, v_par, true, CASE WHEN v_via = 'colegio' THEN v_sec END);

    IF v_via = 'web' THEN
      INSERT INTO public.tutor_verificacion (tutor_id, parentesco, estado, revisado_por, revisado_en)
      VALUES (v_prev_tut, v_par,
              CASE WHEN v_ti IN (6, 14) THEN 'pendiente' ELSE 'revisado' END,
              CASE WHEN v_ti IN (6, 14) THEN NULL ELSE v_dir END,
              CASE WHEN v_ti IN (6, 14) THEN NULL ELSE now() - interval '20 days' END);
    END IF;
  END LOOP;

  -- Permisos de la secretaría
  INSERT INTO public.permisos_usuario (usuario_id, colegio_id, permiso, otorgado_por) VALUES
    (v_sec, p_colegio, 'licencias.aprobar', v_dir),
    (v_sec, p_colegio, 'vinculos.revisar',  v_dir);

  -- Asignaciones: 4 profesores x 2 materias, en los 4 cursos (8 materias por curso)
  INSERT INTO public.asignaciones_profesor (profesor_id, materia_id, curso_id)
  SELECT x.prof, x.mat, c.id
    FROM (VALUES (v_p1, v_mat), (v_p1, v_fis), (v_p2, v_len), (v_p2, v_soc),
                 (v_p3, v_bio), (v_p3, v_qui), (v_p4, v_efi), (v_p4, v_ing)) x(prof, mat)
    CROSS JOIN public.cursos c WHERE c.colegio_id = p_colegio;

  -- Asesores de curso (cada uno ve todas las materias de su curso)
  INSERT INTO public.asesor_curso (colegio_id, curso_id, profesor_id, año, asignado_por) VALUES
    (p_colegio, v_c3, v_p3, v_anio, v_dir),
    (p_colegio, v_c4, v_p4, v_anio, v_dir),
    (p_colegio, v_c5, v_p2, v_anio, v_dir),
    (p_colegio, v_c6, v_p1, v_anio, v_dir);

  -- Últimos 10 días hábiles hasta hoy
  SELECT array_agg(d ORDER BY d) INTO v_dias FROM (
    SELECT d::date AS d FROM generate_series(v_hoy - 20, v_hoy, interval '1 day') d
    WHERE extract(isodow FROM d) < 6 ORDER BY d DESC LIMIT 10) x;
  v_n_dias := array_length(v_dias, 1);

  -- Actividades, notas, SER/decidir, tarea abierta, asistencia por materia y bitácora
  FOR a IN
    SELECT ap.profesor_id, ap.materia_id, ap.curso_id, m.nombre AS materia
    FROM public.asignaciones_profesor ap JOIN public.materias m ON m.id = ap.materia_id
    WHERE m.colegio_id = p_colegio
  LOOP
    FOR t IN 1 .. v_trim LOOP
      v_inicio := CASE t WHEN 1 THEN make_date(v_anio, 2, 10) WHEN 2 THEN make_date(v_anio, 6, 2) ELSE make_date(v_anio, 9, 1) END;
      FOR k IN 1 .. 5 LOOP
        INSERT INTO public.actividades (titulo, descripcion, tipo, max_puntos, curso_id, materia_id, trimestre,
                                        fecha_limite, hora_limite, creado_por, permite_entrega_tardia)
        VALUES (
          CASE k
            WHEN 1 THEN 'Práctica ' || t || ': ejercicios de ' || a.materia
            WHEN 2 THEN 'Trabajo en grupo ' || t
            WHEN 3 THEN 'Exposición: ' || a.materia
            WHEN 4 THEN 'Evaluación escrita ' || t
            ELSE 'Prueba de comprensión ' || t END,
          'Actividad de ejemplo de la cuenta de prueba.',
          CASE WHEN k <= 3 THEN 'hacer' ELSE 'saber' END,
          CASE WHEN k <= 3 THEN 40 ELSE 45 END,
          a.curso_id, a.materia_id, t,
          LEAST(v_hoy - 2, v_inicio + (k * 12)),
          '23:59', a.profesor_id, false)
        RETURNING id INTO v_act;

        FOR e IN SELECT id FROM public.estudiantes WHERE curso_id = a.curso_id LOOP
          v_base := CASE WHEN e.id = ANY (v_riesgo) THEN 0.30
                         WHEN e.id = ANY (v_excel) THEN 0.985
                         ELSE 0.55 + (abs(hashtext(e.id::text)) % 40) / 100.0 END;
          v_valor := round(LEAST(1, GREATEST(0.20, v_base + (random() - 0.5)
                           * CASE WHEN e.id = ANY (v_excel) THEN 0.04 ELSE 0.2 END))
                           * CASE WHEN k <= 3 THEN 40 ELSE 45 END);
          INSERT INTO public.notas (actividad_id, estudiante_id, valor, creado_por)
          VALUES (v_act, e.id, v_valor, a.profesor_id);
        END LOOP;
      END LOOP;

      FOR e IN SELECT id FROM public.estudiantes WHERE curso_id = a.curso_id LOOP
        INSERT INTO public.calificaciones (estudiante_id, materia_id, trimestre, nota_ser, nota_decidir)
        VALUES (e.id, a.materia_id, t,
                CASE WHEN e.id = ANY (v_riesgo) THEN 5 WHEN e.id = ANY (v_excel) THEN 10
                     ELSE 7 + (abs(hashtext(e.id::text || t)) % 4) END,
                CASE WHEN e.id = ANY (v_riesgo) THEN 2 WHEN e.id = ANY (v_excel) THEN 5
                     ELSE 3 + (abs(hashtext(e.id::text || a.materia_id::text)) % 3) END)
        ON CONFLICT (estudiante_id, materia_id, trimestre) DO NOTHING;
      END LOOP;
    END LOOP;

    INSERT INTO public.actividades (titulo, descripcion, tipo, max_puntos, curso_id, materia_id, trimestre,
                                    fecha_limite, hora_limite, creado_por, permite_entrega_tardia)
    VALUES ('Tarea: investigación sobre ' || a.materia,
            'Sube tu trabajo en PDF o imagen antes de la fecha límite.',
            'hacer', 40, a.curso_id, a.materia_id, v_trim, v_hoy + 5, '23:59', a.profesor_id, true);

    FOREACH v_d IN ARRAY v_dias LOOP
      FOR e IN SELECT id FROM public.estudiantes WHERE curso_id = a.curso_id LOOP
        v_valor := random();
        INSERT INTO public.asistencias_materia (estudiante_id, curso_id, materia_id, profesor_id, fecha, sesion, estado,
                                                 metodo, hora_llegada, minutos_retraso)
        VALUES (e.id, a.curso_id, a.materia_id, a.profesor_id, v_d, 'regular',
                CASE WHEN v_valor < 0.06 THEN 'falta' WHEN v_valor < 0.12 THEN 'retraso' ELSE 'presente' END,
                'manual', NULL,
                CASE WHEN v_valor >= 0.06 AND v_valor < 0.12 THEN 5 + (random() * 10)::int END);
      END LOOP;
    END LOOP;

    FOR i IN 1 .. 3 LOOP
      INSERT INTO public.bitacora_docente (colegio_id, profesor_id, curso_id, materia_id, fecha, tema, tipo_actividad, estado, detalle)
      VALUES (p_colegio, a.profesor_id, a.curso_id, a.materia_id, v_dias[v_n_dias - i + 1],
              'Avance de ' || a.materia || ', sesión ' || i,
              CASE i WHEN 1 THEN 'Clase teórica' WHEN 2 THEN 'Práctica' ELSE 'Evaluación' END,
              CASE WHEN i = 3 THEN 'pendiente' ELSE 'culminado' END,
              'Registro de ejemplo de la cuenta de prueba.');
    END LOOP;
  END LOOP;

  -- Asistencia diaria y portería (entrada y salida); una salida anticipada
  FOREACH v_d IN ARRAY v_dias LOOP
    FOR e IN SELECT id, curso_id FROM public.estudiantes WHERE colegio_id = p_colegio LOOP
      v_valor := random();
      INSERT INTO public.asistencias (estudiante_id, curso_id, fecha, estado, registrado_por)
      VALUES (e.id, e.curso_id, v_d, CASE WHEN v_valor < 0.05 THEN 'falta' WHEN v_valor < 0.12 THEN 'retraso' ELSE 'presente' END, v_reg);
      IF v_valor >= 0.05 THEN
        INSERT INTO public.asistencia_porteria (colegio_id, estudiante_id, fecha, hora, turno, tipo, estado, metodo, registrado_por)
        VALUES (p_colegio, e.id, v_d,
                (v_d + time '07:15' + (CASE WHEN v_valor < 0.12 THEN 25 ELSE (random() * 14)::int END) * interval '1 minute') AT TIME ZONE 'America/La_Paz',
                'manana', 'entrada', CASE WHEN v_valor < 0.12 THEN 'atraso' ELSE 'a_tiempo' END, 'qr', v_reg);
        IF v_d < v_hoy THEN
          IF e.id = v_est08 AND v_d = v_dias[v_n_dias - 1] THEN
            INSERT INTO public.asistencia_porteria (colegio_id, estudiante_id, fecha, hora, turno, tipo, estado, metodo, registrado_por, motivo)
            VALUES (p_colegio, e.id, v_d, (v_d + time '10:40') AT TIME ZONE 'America/La_Paz',
                    'manana', 'salida', 'salida_anticipada', 'manual', v_reg, 'Lo recogió su madre por cita médica')
            RETURNING id INTO v_id;
            INSERT INTO public.porteria_alertas (colegio_id, estudiante_id, fecha, tipo, registro_id)
            VALUES (p_colegio, e.id, v_d, 'salida_anticipada', v_id);
          ELSE
            INSERT INTO public.asistencia_porteria (colegio_id, estudiante_id, fecha, hora, turno, tipo, estado, metodo, registrado_por)
            VALUES (p_colegio, e.id, v_d, (v_d + time '12:32' + (random() * 8)::int * interval '1 minute') AT TIME ZONE 'America/La_Paz',
                    'manana', 'salida', 'normal', 'qr', v_reg);
          END IF;
        END IF;
      END IF;
    END LOOP;
  END LOOP;

  -- Alertas de atraso de los últimos 3 días
  INSERT INTO public.porteria_alertas (colegio_id, estudiante_id, fecha, tipo, registro_id)
  SELECT colegio_id, estudiante_id, fecha, 'atraso', id FROM public.asistencia_porteria
   WHERE colegio_id = p_colegio AND estado = 'atraso' AND fecha >= v_dias[GREATEST(1, v_n_dias - 2)];

  -- Licencias (las aprobadas reciben número LIC y QR por el trigger de la 128)
  INSERT INTO public.config_licencias (colegio_id) VALUES (p_colegio) ON CONFLICT DO NOTHING;

  INSERT INTO public.licencias (colegio_id, estudiante_id, tutor_id, motivo, fecha_inicio, fecha_fin, descripcion, estado,
                                resuelto_por, resuelto_en)
  VALUES
    (p_colegio, v_est01, v_tut, 'salud', v_dias[3], v_dias[3],
     'Consulta médica programada por la mañana.', 'aprobada', v_dir, now() - interval '6 days'),
    (p_colegio, v_est06, v_tut, 'viaje', v_hoy + 3, v_hoy + 4,
     'Viaje familiar por un compromiso en Cochabamba.', 'pendiente', NULL, NULL);

  k := 0;
  FOR e IN
    SELECT DISTINCT ON (te.estudiante_id) te.tutor_id, te.estudiante_id
      FROM public.tutor_estudiante te JOIN public.estudiantes es ON es.id = te.estudiante_id
     WHERE es.colegio_id = p_colegio AND te.tutor_id <> v_tut AND te.activo
     ORDER BY te.estudiante_id, te.tutor_id
     LIMIT 10
  LOOP
    k := k + 1;
    IF k <= 8 THEN
      INSERT INTO public.licencias (colegio_id, estudiante_id, tutor_id, motivo, fecha_inicio, fecha_fin, descripcion, estado,
                                    resuelto_por, resuelto_en)
      VALUES (p_colegio, e.estudiante_id, e.tutor_id, v_motivos[1 + k % 5], v_dias[k], v_dias[LEAST(k + 1, v_n_dias)],
              CASE v_motivos[1 + k % 5]
                WHEN 'salud' THEN 'Control médico y reposo indicado por el doctor.'
                WHEN 'viaje' THEN 'Viaje familiar al interior por motivo de salud de un familiar.'
                WHEN 'emergencia' THEN 'Emergencia familiar, se informó por teléfono al colegio.'
                WHEN 'academico' THEN 'Participación en olimpiada científica departamental.'
                ELSE 'Trámite de documentos personales.' END,
              'aprobada', CASE WHEN k % 2 = 0 THEN v_dir ELSE v_sec END, now() - ((12 - k) || ' days')::interval)
      RETURNING id INTO v_id;
      IF k = 8 THEN
        UPDATE public.licencias SET estado = 'anulada', anulada_por = v_dir, anulada_en = now() - interval '1 day',
               motivo_anulacion = 'El estudiante asistió normalmente; licencia registrada por error'
         WHERE id = v_id;
      ELSIF k IN (2, 5) THEN
        INSERT INTO public.licencia_impresiones (licencia_id, colegio_id, usuario_id, tipo)
        VALUES (v_id, p_colegio, v_sec, 'original');
      END IF;
    ELSE
      INSERT INTO public.licencias (colegio_id, estudiante_id, tutor_id, motivo, fecha_inicio, fecha_fin, descripcion, estado)
      VALUES (p_colegio, e.estudiante_id, e.tutor_id, 'salud', v_hoy + (k - 7), v_hoy + (k - 7),
              'Cita con el especialista, se adjunta la orden médica.', 'pendiente');
    END IF;
  END LOOP;

  -- Licencia en ventanilla (la registra la secretaría; queda aprobada en el acto)
  INSERT INTO public.licencias (colegio_id, estudiante_id, tutor_id, motivo, fecha_inicio, fecha_fin, descripcion, estado,
                                resuelto_por, resuelto_en, via, solicitante_nombre, solicitante_carnet,
                                solicitante_parentesco, registrado_por)
  VALUES (p_colegio, (p_usuarios->>'est20')::uuid, NULL, 'emergencia', v_dias[v_n_dias - 1], v_dias[v_n_dias - 1],
          'La abuela se presentó en el colegio por una emergencia familiar.', 'aprobada',
          v_sec, now() - interval '1 day', 'ventanilla', 'MARÍA ELENA JUSTINIANO ROCA', '5874123', 'abuela', v_sec)
  RETURNING id INTO v_id;
  INSERT INTO public.licencia_impresiones (licencia_id, colegio_id, usuario_id, tipo) VALUES (v_id, p_colegio, v_sec, 'original');

  -- Comunicados
  INSERT INTO public.comunicados (colegio_id, emisor_id, tipo_emisor, tipo_destinatario, asunto, contenido, categoria, created_at)
  VALUES (p_colegio, v_dir, 'director', 'colegio', 'Reunión de padres de familia',
          'Se convoca a reunión general de padres de familia el próximo viernes a las 19:00 en el salón del colegio. Se tratará el avance del trimestre.',
          'Informativo', now() - interval '3 days')
  RETURNING id INTO v_com;
  INSERT INTO public.comunicados_estudiante (comunicado_id, estudiante_id, leido_at)
  SELECT v_com, id, CASE WHEN random() < 0.6 THEN now() - interval '2 days' END
  FROM public.estudiantes WHERE colegio_id = p_colegio;

  INSERT INTO public.comunicados (colegio_id, emisor_id, tipo_emisor, tipo_destinatario, destinatario_id, materia_id, asunto, contenido, categoria, destinatario_nombre, created_at)
  VALUES (p_colegio, v_p1, 'profesor', 'curso', v_c6, v_mat, 'Evaluación de Matemática',
          'La evaluación escrita será el jueves. Repasen los ejercicios de la práctica.', 'Informativo', '6° Secundaria A',
          now() - interval '1 day')
  RETURNING id INTO v_com;
  INSERT INTO public.comunicados_estudiante (comunicado_id, estudiante_id)
  SELECT v_com, id FROM public.estudiantes WHERE curso_id = v_c6;

  INSERT INTO public.comunicados (colegio_id, emisor_id, tipo_emisor, tipo_destinatario, destinatario_id, asunto, contenido, categoria, destinatario_nombre, created_at)
  VALUES (p_colegio, v_dir, 'director', 'estudiante', (p_usuarios->>'est04')::uuid, 'Citación a padres',
          'Se solicita la presencia del padre, madre o tutor en dirección para conversar sobre el rendimiento del estudiante.',
          'Citación', 'Santiago Peña Cuéllar', now() - interval '5 hours')
  RETURNING id INTO v_com;
  INSERT INTO public.comunicados_estudiante (comunicado_id, estudiante_id) VALUES (v_com, (p_usuarios->>'est04')::uuid);

  -- Pagos de mensualidades (febrero hasta el último mes cobrable)
  FOR e IN
    SELECT es.id, split_part(u.nombre_completo, ' ', 1) AS ap,
           (SELECT te.tutor_id FROM public.tutor_estudiante te
             WHERE te.estudiante_id = es.id AND te.activo ORDER BY te.tutor_id LIMIT 1) AS tut,
           row_number() OVER (ORDER BY es.id) AS rn
      FROM public.estudiantes es JOIN public.usuarios u ON u.id = es.id
     WHERE es.colegio_id = p_colegio
  LOOP
    FOR i IN 2 .. v_ultimo_mes LOOP
      IF e.tut IS NOT NULL THEN
        v_met := CASE WHEN i % 3 = 0 THEN 'qr' ELSE 'transferencia' END;
        IF i = v_ultimo_mes AND (e.tut = v_tut OR e.rn % 9 = 0) THEN
          -- El último mes queda en revisión: la secretaría lo aprueba
          INSERT INTO public.pagos_mensualidad (estudiante_id, tutor_id, colegio_id, año, mes, monto_bs, estado, metodo_pago,
                                                comprobante_url, comprobante_nombre, observacion_tutor, numero_transaccion, monto_declarado)
          VALUES (e.id, e.tut, p_colegio, v_anio, i, 250, 'en_revision', v_met, v_comprobante, 'comprobante.svg',
                  'Pago por transferencia bancaria.',
                  'TRX' || v_anio || lpad(i::text, 2, '0') || upper(left(replace(e.id::text, '-', ''), 6)), 250);
        ELSIF i = v_ultimo_mes AND e.rn % 7 = 0 THEN
          NULL;  -- en mora
        ELSE
          INSERT INTO public.pagos_mensualidad (estudiante_id, tutor_id, colegio_id, año, mes, monto_bs, estado, metodo_pago,
                                                comprobante_url, comprobante_nombre, numero_transaccion, monto_declarado, created_at)
          VALUES (e.id, e.tut, p_colegio, v_anio, i, 250, 'aprobado', v_met, v_comprobante, 'comprobante.svg',
                  'TRX' || v_anio || lpad(i::text, 2, '0') || upper(left(replace(e.id::text, '-', ''), 6)), 250,
                  make_date(v_anio, i, 5));
        END IF;
      ELSIF random() < 0.85 AND i < v_mes_actual THEN
        INSERT INTO public.pagos_mensualidad (estudiante_id, tutor_id, colegio_id, año, mes, monto_bs, estado,
                                              nombre_pagador, registrado_por, created_at)
        VALUES (e.id, NULL, p_colegio, v_anio, i, 250, 'aprobado', 'Familia ' || e.ap, v_sec, make_date(v_anio, i, 8));
      END IF;
    END LOOP;
  END LOOP;

  -- Recibos con QR: 15 en efectivo y 3 por transferencia, en los últimos 3 días hábiles
  INSERT INTO public.config_recibos (colegio_id, activo) VALUES (p_colegio, true)
  ON CONFLICT (colegio_id) DO UPDATE SET activo = true;

  k := 0;
  FOR e IN
    (SELECT id, 'efectivo'::text AS met FROM public.pagos_mensualidad
      WHERE colegio_id = p_colegio AND tutor_id IS NULL AND estado = 'aprobado' AND recibo_id IS NULL
      ORDER BY mes DESC, id LIMIT 15)
    UNION ALL
    (SELECT id, metodo_pago FROM public.pagos_mensualidad
      WHERE colegio_id = p_colegio AND tutor_id IS NOT NULL AND tutor_id <> v_tut AND estado = 'aprobado'
        AND metodo_pago = 'transferencia' AND recibo_id IS NULL
      ORDER BY mes DESC, id LIMIT 3)
  LOOP
    k := k + 1;
    v_fecha := CASE WHEN k <= 6 THEN v_dias[v_n_dias - 2] WHEN k <= 12 OR k > 15 THEN v_dias[v_n_dias - 1] ELSE v_dias[v_n_dias] END;
    INSERT INTO public.recibo_series (colegio_id, anio, ultimo) VALUES (p_colegio, v_anio, 1)
    ON CONFLICT (colegio_id, anio) DO UPDATE SET ultimo = public.recibo_series.ultimo + 1
    RETURNING ultimo INTO v_seq;

    INSERT INTO public.recibos (colegio_id, anio, numero_seq, numero, metodo_pago, total_bs, pagador, detalle,
                                emitido_por, emitido_en, fecha_emision)
    SELECT p_colegio, v_anio, v_seq, 'REC-' || v_anio || '-' || lpad(v_seq::text, 6, '0'), e.met, pg.monto_bs,
           coalesce(pg.nombre_pagador, (SELECT nombre_completo FROM public.usuarios WHERE id = pg.tutor_id)),
           jsonb_build_array(jsonb_build_object(
             'pago_id', pg.id, 'estudiante_id', pg.estudiante_id,
             'estudiante', regexp_replace(btrim(u.nombre_completo), '\s+', ' ', 'g'),
             'carnet', es.carnet, 'curso', c.nombre_completo, 'año', pg."año", 'mes', pg.mes,
             'concepto', 'Mensualidad', 'monto_bs', pg.monto_bs)),
           v_sec, (v_fecha + time '08:30' + (k * 17) * interval '1 minute') AT TIME ZONE 'America/La_Paz', v_fecha
      FROM public.pagos_mensualidad pg
      JOIN public.estudiantes es ON es.id = pg.estudiante_id
      JOIN public.usuarios u ON u.id = es.id
      LEFT JOIN public.cursos c ON c.id = es.curso_id
     WHERE pg.id = e.id
    RETURNING id INTO v_rec;

    UPDATE public.pagos_mensualidad SET recibo_id = v_rec WHERE id = e.id;
    INSERT INTO public.recibo_impresiones (recibo_id, colegio_id, usuario_id, tipo) VALUES (v_rec, p_colegio, v_sec, 'original');
    IF k IN (2, 9) THEN
      INSERT INTO public.recibo_impresiones (recibo_id, colegio_id, usuario_id, tipo) VALUES (v_rec, p_colegio, v_dir, 'duplicado');
    END IF;
    IF k = 4 THEN
      UPDATE public.recibos SET estado = 'anulado', anulado_por = v_dir, anulado_en = now() - interval '2 days',
             motivo_anulacion = 'Se registró el mes equivocado'
       WHERE id = v_rec;
      UPDATE public.pagos_mensualidad SET recibo_id = NULL WHERE id = e.id;
    END IF;
  END LOOP;

  -- Cierres de caja de la secretaría (2 días pasados; el de hoy queda abierto)
  FOR i IN 1 .. 2 LOOP
    v_fecha := v_dias[v_n_dias - 3 + i];
    CONTINUE WHEN v_fecha >= v_hoy;
    v_tot := public._caja_totales(p_colegio, v_sec, v_fecha);
    v_esp := 100 + (v_tot->>'efectivo')::numeric;
    INSERT INTO public.cierres_caja (colegio_id, fecha, cajero_id, estado, fondo_inicial,
      total_efectivo, total_transferencia, total_qr, n_recibos, n_anulados, monto_anulados,
      efectivo_entregado, efectivo_esperado, efectivo_contado, diferencia, observacion, cerrado_en)
    VALUES (p_colegio, v_fecha, v_sec, 'cerrado', 100,
      (v_tot->>'efectivo')::numeric, (v_tot->>'transferencia')::numeric, (v_tot->>'qr')::numeric,
      (v_tot->>'n_recibos')::int, (v_tot->>'n_anulados')::int, (v_tot->>'monto_anulados')::numeric,
      0, v_esp, CASE WHEN i = 2 THEN v_esp - 10 ELSE v_esp END, CASE WHEN i = 2 THEN -10 ELSE 0 END,
      CASE WHEN i = 2 THEN 'Faltan Bs 10: se entregó mal el cambio a un padre' END,
      (v_fecha + time '18:05') AT TIME ZONE 'America/La_Paz');
  END LOOP;

  -- Conciliación bancaria: perfil del banco, una carga y una corrección del director
  INSERT INTO public.perfiles_extracto (colegio_id, nombre, banco, mapeo, creado_por)
  VALUES (p_colegio, 'Banco Unión - cuenta corriente', 'Banco Unión',
          '{"fecha":"Fecha","referencia":"Referencia","descripcion":"Descripción","credito":"Crédito","debito":"Débito","monto":null,"saldo":"Saldo"}'::jsonb,
          v_sec)
  RETURNING id INTO v_perfil;

  UPDATE public.pagos_mensualidad
     SET conciliado_en = (make_date(v_anio, LEAST(mes + 1, 12), 3) + time '10:00') AT TIME ZONE 'America/La_Paz',
         conciliado_por = v_sec, conciliacion_ref = numero_transaccion
   WHERE colegio_id = p_colegio AND tutor_id IS NOT NULL AND estado = 'aprobado' AND mes <= 9;
  GET DIAGNOSTICS v_nconc = ROW_COUNT;
  v_mconc := v_nconc * 250;

  INSERT INTO public.conciliaciones (colegio_id, usuario_id, perfil_id, archivo_nombre, n_filas, n_creditos, n_conciliados,
                                     n_monto_distinto, n_no_aparece, n_sin_pago, monto_creditos, monto_conciliado, created_at)
  VALUES (p_colegio, v_sec, v_perfil, 'extracto-banco-union-febrero-septiembre.xlsx', v_nconc + 14, v_nconc + 3, v_nconc,
          1, 2, 2, v_mconc + 750, v_mconc, (make_date(v_anio, 10, 3) + time '10:00') AT TIME ZONE 'America/La_Paz');

  SELECT id INTO v_pago FROM public.pagos_mensualidad
   WHERE colegio_id = p_colegio AND conciliado_en IS NOT NULL AND mes = 9 ORDER BY id LIMIT 1;
  IF v_pago IS NOT NULL THEN
    INSERT INTO public.conciliacion_ajustes (colegio_id, pago_id, pago_id_original, usuario_id, referencia_previa, motivo, created_at)
    SELECT p_colegio, id, id, v_dir, conciliacion_ref,
           'El depósito corresponde a otro estudiante; se revisará con el padre', now() - interval '20 days'
      FROM public.pagos_mensualidad WHERE id = v_pago;
    UPDATE public.pagos_mensualidad SET conciliado_en = NULL, conciliado_por = NULL, conciliacion_ref = NULL WHERE id = v_pago;
  END IF;

  -- Inscripciones de la gestión: documentos, confirmados (algunos incompletos) y un profesor habilitado
  WITH ins AS (
    INSERT INTO public.documentos_requeridos (colegio_id, nombre, orden) VALUES
      (p_colegio, 'Certificado de nacimiento', 1),
      (p_colegio, 'Libreta del año anterior', 2),
      (p_colegio, 'Fotocopia de carnet del estudiante', 3)
    RETURNING id, orden)
  SELECT array_agg(id ORDER BY orden) INTO v_docs FROM ins;

  INSERT INTO public.inscripciones (colegio_id, estudiante_id, gestion, confirmada_en, confirmada_por, nuevo)
  SELECT p_colegio, x.id, v_anio, now() - ((x.rn % 9) + 1) * interval '1 day',
         CASE WHEN x.curso_id = v_c3 THEN v_p3 ELSE v_sec END, (x.rn % 13 = 0)
    FROM (SELECT id, curso_id, row_number() OVER (ORDER BY id) AS rn
            FROM public.estudiantes WHERE colegio_id = p_colegio) x
   WHERE x.rn % 3 <> 0;

  INSERT INTO public.inscripcion_documentos (inscripcion_id, documento_id, marcado_por, marcado_en)
  SELECT i.id, d.doc, i.confirmada_por, i.confirmada_en
    FROM public.inscripciones i
    CROSS JOIN LATERAL unnest(v_docs) WITH ORDINALITY AS d(doc, ord)
   WHERE i.colegio_id = p_colegio
     AND NOT (d.ord = 3 AND abs(hashtext(i.estudiante_id::text)) % 4 = 0);

  INSERT INTO public.permisos_inscripcion (colegio_id, profesor_id, curso_id, desde, hasta, activo, otorgado_por)
  VALUES (p_colegio, v_p3, v_c3, v_hoy - 5, v_hoy + 10, true, v_dir);

  RETURN jsonb_build_object(
    'ok', true,
    'cursos',       (SELECT count(*) FROM public.cursos WHERE colegio_id = p_colegio),
    'estudiantes',  (SELECT count(*) FROM public.estudiantes WHERE colegio_id = p_colegio),
    'tutores',      (SELECT count(*) FROM public.tutores_familia WHERE colegio_id = p_colegio),
    'actividades',  (SELECT count(*) FROM public.actividades ac JOIN public.cursos c ON c.id = ac.curso_id WHERE c.colegio_id = p_colegio),
    'licencias',    (SELECT count(*) FROM public.licencias WHERE colegio_id = p_colegio),
    'recibos',      (SELECT count(*) FROM public.recibos WHERE colegio_id = p_colegio),
    'inscripciones',(SELECT count(*) FROM public.inscripciones WHERE colegio_id = p_colegio)
  );
END $function$;

COMMIT;
