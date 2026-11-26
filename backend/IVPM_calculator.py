import re


def _normalizar_texto(valor):
    if valor is None:
        return ""
    if isinstance(valor, list):
        return ", ".join(str(x).strip().lower() for x in valor if x is not None)
    return str(valor).strip().lower()


def _es_no_puntuable(txt):
    if not txt:
        return True
    patrones_nulos = [
        "no sabe",
        "no responde",
        "no contesta",
        "no recuerdo",
        "no recuerda",
        "sin información",
        "sin informacion",
        "no aplica",
        "nan",
        "none",
    ]
    return any(p in txt for p in patrones_nulos)


DERIVACIONES_DIMENSION = {
    "Salud": {
        "departamento": "Departamento de Atención Médica de Adultos Mayores / CESFAM",
        "accion": "Evaluación geriátrica integral, continuidad de tratamiento y gestión de ayudas técnicas.",
    },
    "Vivienda": {
        "departamento": "Departamento de Vivienda y Habitabilidad / SECPLA",
        "accion": "Evaluación técnica habitacional, seguridad eléctrica, saneamiento y subsidios de mejoramiento.",
    },
    "Caracterización Social": {
        "departamento": "Departamento Social DIDECO / Oficina RSH",
        "accion": "Actualización de Registro Social de Hogares, apoyo alimentario y subsidios monetarios.",
    },
    "Redes de Apoyo": {
        "departamento": "Oficina Comunal del Adulto Mayor / Programa Vínculos",
        "accion": "Activación de redes comunitarias, seguimiento psicosocial y apoyo a cuidadores.",
    },
    "Antecedentes Laborales": {
        "departamento": "Oficina de Pensiones y Previsión Social / OMIL",
        "accion": "Orientación previsional (PGU/pensiones) y apoyo en generación de ingresos.",
    },
    "Participación Comunitaria": {
        "departamento": "Oficina del Adulto Mayor / Organizaciones Comunitarias",
        "accion": "Vinculación con clubes de adulto mayor, talleres y programas municipales.",
    },
}


def calcular_ivpm_registro(row):
    """
    Calcula el IVPM global, el desglose de las 8 dimensiones de la Ficha Técnica Individual,
    los 3 índices específicos de riesgo y la derivación municipal sugerida.

    Retorna: (puntaje_global, nivel_riesgo, detalle_tecnico)
    """
    if not isinstance(row, dict):
        return None, "Sin evaluar", {}

    row_lower = {str(k).strip().lower(): v for k, v in row.items()}

    def get_raw(exact_keys, contains_patterns=None):
        for k in exact_keys:
            kl = k.lower()
            if kl in row_lower and row_lower[kl] is not None and str(row_lower[kl]).strip() != "":
                return row_lower[kl]
        if contains_patterns:
            for pat in contains_patterns:
                pat_l = pat.lower()
                for rk, rv in row_lower.items():
                    if pat_l in rk and rv is not None and str(rv).strip() != "":
                        return rv
        return None

    def get_val(exact_keys, contains_patterns=None):
        return _normalizar_texto(get_raw(exact_keys, contains_patterns))

    # =========================================================================
    # FILTRO DE ADMISIBILIDAD DE LA VISITA
    # =========================================================================
    hallazgo = get_val(
        ["hallazgo", "situacion_visita"],
        ["hallazgo", "situación de la persona mayor", "situacion de la persona mayor"],
    )
    estados_no_admisibles = [
        "no se encuentra",
        "no hay moradores",
        "fallecida",
        "no acepta participar",
        "no desean participar",
        "difícil acceso",
        "dificil acceso",
        "no vive ninguna persona mayor",
    ]
    if any(est in hallazgo for est in estados_no_admisibles):
        return None, "Sin evaluar", {}

    def promedio_ponderado(items_peso_valor):
        validos = [(p, v) for (p, v) in items_peso_valor if v is not None]
        if not validos:
            return None
        suma_pesos = sum(p for p, _ in validos)
        if suma_pesos <= 0:
            return None
        return round(sum(p * v for p, v in validos) / suma_pesos, 1)

    # =========================================================================
    # DIMENSIÓN 1: CARACTERIZACIÓN TERRITORIAL (Descriptiva)
    # =========================================================================
    territorio_info = {
        "franja": str(get_raw(["franja"], ["franja"]) or "No registrado").strip(),
        "unidad_vecinal": str(get_raw(["unidad_vecinal", "villa"], ["unidad vecinal", "villa"]) or "No registrada").strip(),
        "direccion": str(get_raw(["direccion"], ["dirección", "direccion"]) or "No registrada").strip(),
    }

    # =========================================================================
    # DIMENSIÓN 2: ANTECEDENTES DE LA PERSONA MAYOR (Descriptiva + Edad)
    # =========================================================================
    edad_raw = get_raw(["edad"], ["edad"])
    edad_num = None
    if edad_raw is not None:
        dig = re.findall(r"\d+", str(edad_raw))
        if dig:
            edad_num = int(dig[0])

    s_edad_riesgo = None
    if edad_num is not None:
        if edad_num >= 80:
            s_edad_riesgo = 100.0
        elif edad_num >= 75:
            s_edad_riesgo = 65.0
        elif edad_num >= 65:
            s_edad_riesgo = 30.0
        else:
            s_edad_riesgo = 0.0

    # =========================================================================
    # DIMENSIÓN 3 (Tabla IVPM 4): CARACTERIZACIÓN SOCIAL (Peso Global: 15%)
    # =========================================================================
    rsh_raw = get_val(
        ["rsh", "tramo_rsh", "rsh_tramo", "registro_social_hogares", "calificacion_socioeconomica"],
        ["tramo del rsh", "registro social", "rsh"],
    )
    rsh_tiene = get_val(["rsh_aplica", "tiene_rsh", "rsh_tiene"], ["cuenta con rsh", "tiene rsh"])

    s_rsh = None
    if rsh_raw:
        if "40%" in rsh_raw or "0%" in rsh_raw:
            s_rsh = 100.0
        elif "50%" in rsh_raw or "41%" in rsh_raw:
            s_rsh = 85.0
        elif "60%" in rsh_raw or "51%" in rsh_raw:
            s_rsh = 70.0
        elif "70%" in rsh_raw or "61%" in rsh_raw:
            s_rsh = 55.0
        elif "80%" in rsh_raw or "71%" in rsh_raw:
            s_rsh = 35.0
        elif "90%" in rsh_raw or "81%" in rsh_raw:
            s_rsh = 20.0
        elif "100%" in rsh_raw or "91%" in rsh_raw:
            s_rsh = 10.0
        elif "no tiene" in rsh_raw or "no sabe" in rsh_raw or rsh_raw == "no":
            s_rsh = 0.0
    elif rsh_tiene in ["no", "no tiene", "no sabe"]:
        s_rsh = 0.0

    alim_freq = get_val(
        ["alimentacion_frecuencia", "frecuencia_alimentacion"],
        ["cuántas veces al día se alimenta", "cuantas veces al dia se alimenta", "frecuencia de alimentación"],
    )
    s_alim_freq = None
    if alim_freq and not _es_no_puntuable(alim_freq):
        if "1" in alim_freq or "una" in alim_freq:
            s_alim_freq = 100.0
        elif "2" in alim_freq or "dos" in alim_freq:
            s_alim_freq = 60.0
        elif "3" in alim_freq or "tres" in alim_freq:
            s_alim_freq = 20.0
        elif "4" in alim_freq or "cuatro" in alim_freq or "más" in alim_freq or "mas" in alim_freq:
            s_alim_freq = 0.0

    alim_car = get_val(
        ["alimentacion_caracteristicas", "alimentacion_calidad", "alimentacion_consiste"],
        ["consiste su alimentación", "consiste su alimentacion", "calidad alimentaria"],
    )
    s_alim_car = None
    if alim_car and not _es_no_puntuable(alim_car):
        if "insuficiente" in alim_car or "falta de recursos" in alim_car:
            s_alim_car = 100.0
        elif "bajo costo" in alim_car or "limitada diversidad" in alim_car:
            s_alim_car = 60.0
        elif "poco variada" in alim_car:
            s_alim_car = 30.0
        elif "variada y suficiente" in alim_car:
            s_alim_car = 0.0

    calef_raw = get_raw(
        ["calefaccion", "calefaccion_abrigo", "sistema_calefaccion"],
        ["calefaccionarse", "abrigarse", "calefacción", "calefaccion"],
    )
    s_calef = None
    if calef_raw is not None:
        opciones_calef = (
            [str(x).strip().lower() for x in calef_raw]
            if isinstance(calef_raw, list)
            else [x.strip().lower() for x in str(calef_raw).split(",")]
        )
        puntajes_calef = []
        for op in opciones_calef:
            if not op or _es_no_puntuable(op) or op in ("otros", "otro"):
                continue
            if "estufa a gas" in op or "gas" in op or "parafina" in op:
                puntajes_calef.append(30.0)
            elif "frazada" in op:
                puntajes_calef.append(50.0)
            elif "no cuenta" in op or "ninguna" in op:
                puntajes_calef.append(100.0)
        if puntajes_calef:
            s_calef = min(puntajes_calef)

    d4_social = promedio_ponderado([
        (0.25, s_rsh),
        (0.25, s_alim_freq),
        (0.25, s_alim_car),
        (0.25, s_calef),
    ])

    # =========================================================================
    # DIMENSIÓN 4 (Tabla IVPM 5): ANTECEDENTES DE SALUD (Peso Global: 15%)
    # =========================================================================
    centro_salud = get_val(
        ["salud_centro_nombre", "centro_salud", "inscrito_cesfam", "prevision_salud"],
        ["centro de salud", "cesfam", "previsión", "prevision"],
    )
    s_salud_acceso = None
    if centro_salud and not _es_no_puntuable(centro_salud):
        if centro_salud in ["no", "no inscrito", "ninguno", "sin previsión", "sin prevision"]:
            s_salud_acceso = 100.0
        else:
            s_salud_acceso = 0.0

    patologia = get_val(
        ["presenta_patologia", "tiene_patologia"],
        ["patología de salud", "patologia de salud", "enfermedad crónica", "enfermedad cronica"],
    )
    s_salud_morb = None
    if patologia and not _es_no_puntuable(patologia):
        if patologia in ["sí", "si"] or patologia.startswith("sí") or patologia.startswith("si,"):
            s_salud_morb = 100.0
        elif patologia == "no" or "ninguna" in patologia:
            s_salud_morb = 0.0

    tratamiento = get_val(
        ["patologias_tratamiento", "continuidad_tratamiento", "en_tratamiento"],
        ["en tratamiento", "tratamiento médico", "tratamiento medico"],
    )
    s_salud_trat = None
    if tratamiento and not _es_no_puntuable(tratamiento):
        if "no aplica" in tratamiento or tratamiento.startswith("sí") or tratamiento.startswith("si"):
            s_salud_trat = 0.0
        elif "algunas" in tratamiento or "parcial" in tratamiento:
            s_salud_trat = 50.0
        elif tratamiento == "no" or tratamiento.startswith("no,"):
            s_salud_trat = 100.0

    vacunas = get_val(
        ["vacunacion", "vacunas", "vacuna_al_dia"],
        ["vacuna", "vacunación", "vacunacion"],
    )
    s_salud_vac = None
    if vacunas and not _es_no_puntuable(vacunas):
        if vacunas.startswith("sí") or vacunas.startswith("si") or "al día" in vacunas or "al dia" in vacunas:
            s_salud_vac = 0.0
        elif "algunas" in vacunas or "parcial" in vacunas:
            s_salud_vac = 50.0
        elif vacunas == "no" or "ninguna" in vacunas:
            s_salud_vac = 100.0

    discapacidad = get_val(
        ["discapacidad_aplica", "presenta_discapacidad"],
        ["alguna discapacidad", "presenta discapacidad"],
    )
    credencial_disc = get_val(
        ["discapacidad_credencial", "credencial_discapacidad"],
        ["credencial de discapacidad", "posee credencial"],
    )
    s_salud_disc = None
    if discapacidad and not _es_no_puntuable(discapacidad):
        if discapacidad == "no":
            s_salud_disc = 0.0
        elif discapacidad in ["sí", "si"] or discapacidad.startswith("sí") or discapacidad.startswith("si"):
            if credencial_disc.startswith("sí") or credencial_disc.startswith("si"):
                s_salud_disc = 50.0
            elif "trámite" in credencial_disc or "tramite" in credencial_disc:
                s_salud_disc = 75.0
            else:
                s_salud_disc = 100.0

    ayuda_tec = get_val(
        ["ayuda_tecnica_aplica", "ayuda_tecnica"],
        ["ayuda técnica", "ayuda tecnica"],
    )
    s_salud_ayuda = None
    if ayuda_tec and not _es_no_puntuable(ayuda_tec):
        if ayuda_tec == "no" or "no requiere" in ayuda_tec:
            s_salud_ayuda = 0.0
        elif "requiere y no" in ayuda_tec or "necesita y no" in ayuda_tec:
            s_salud_ayuda = 100.0
        elif ayuda_tec.startswith("sí") or ayuda_tec.startswith("si"):
            s_salud_ayuda = 50.0

    d5_salud = promedio_ponderado([
        (0.15, s_salud_acceso),
        (0.20, s_salud_morb),
        (0.20, s_salud_trat),
        (0.10, s_salud_vac),
        (0.15, s_salud_disc),
        (0.20, s_salud_ayuda),
    ])

    # =========================================================================
    # DIMENSIÓN 5 (Tabla IVPM 6): VIVIENDA Y HABITABILIDAD (Peso Global: 15%)
    # =========================================================================
    tenencia = get_val(
        ["situacion_habitacional", "tenencia_vivienda"],
        ["situación habitacional", "situacion habitacional"],
    )
    s_viv_tenencia = None
    if tenencia and not _es_no_puntuable(tenencia) and tenencia != "otro":
        if "cedida" in tenencia or "allegado" in tenencia or "calle" in tenencia:
            s_viv_tenencia = 100.0
        elif any(t in tenencia for t in ["deuda", "arrendatario", "usufructo", "herencia", "copropiedad"]):
            s_viv_tenencia = 50.0
        elif "propietario" in tenencia:
            s_viv_tenencia = 0.0

    material = get_val(
        ["material_predominante", "material_vivienda"],
        ["material predominante"],
    )
    s_viv_material = None
    if material and not _es_no_puntuable(material):
        if "sólido" in material or "solido" in material:
            s_viv_material = 0.0
        elif "madera" in material or "mixto" in material:
            s_viv_material = 100.0

    electrica = get_val(
        ["revision_electrica", "sistema_electrico"],
        ["revisión al sistema eléctrico", "revision al sistema electrico", "sistema eléctrico"],
    )
    s_viv_electrica = None
    if electrica and not _es_no_puntuable(electrica):
        if "menos de 1" in electrica:
            s_viv_electrica = 0.0
        elif "entre 1 y 5" in electrica or "1 y 5" in electrica:
            s_viv_electrica = 33.3
        elif "más de 5" in electrica or "mas de 5" in electrica:
            s_viv_electrica = 66.7
        elif "nunca" in electrica:
            s_viv_electrica = 100.0

    alc_tipo = get_val(
        ["alcantarillado_tipo", "sistema_alcantarillado"],
        ["cómo es el sistema de alcantarillado", "como es el sistema de alcantarillado"],
    )
    alc_prob = get_val(
        ["alcantarillado_problemas", "problemas_alcantarillado"],
        ["obstrucción, rebalse o filtración", "obstruccion, rebalse o filtracion"],
    )
    pts_alc = []
    if alc_tipo and not _es_no_puntuable(alc_tipo):
        if "compartido" in alc_tipo:
            pts_alc.append(1.0)
        elif "individual" in alc_tipo:
            pts_alc.append(0.0)
    if alc_prob and not _es_no_puntuable(alc_prob):
        if alc_prob in ["sí", "si"] or alc_prob.startswith("sí") or alc_prob.startswith("si"):
            pts_alc.append(3.0)
        elif alc_prob == "no":
            pts_alc.append(0.0)
    s_viv_alcantarillado = (max(pts_alc) / 3.0) * 100.0 if pts_alc else None

    estado_viv = get_val(
        ["estado_vivienda", "conservacion_vivienda"],
        ["estado general de su vivienda", "estado general de la vivienda"],
    )
    s_viv_estado = None
    if estado_viv and not _es_no_puntuable(estado_viv):
        if "muy malo" in estado_viv or "inhabitable" in estado_viv:
            s_viv_estado = 100.0
        elif "malo" in estado_viv:
            s_viv_estado = 66.7
        elif "regular" in estado_viv:
            s_viv_estado = 33.3
        elif "bueno" in estado_viv:
            s_viv_estado = 0.0

    d6_vivienda = promedio_ponderado([
        (0.15, s_viv_tenencia),
        (0.20, s_viv_material),
        (0.25, s_viv_electrica),
        (0.20, s_viv_alcantarillado),
        (0.20, s_viv_estado),
    ])

    # =========================================================================
    # DIMENSIÓN 6 (Tabla IVPM 7): PARTICIPACIÓN COMUNITARIA (Peso Global: 10%)
    # =========================================================================
    prog_social = get_val(
        ["programa_social", "participa_programa"],
        ["programa social o municipal"],
    )
    s_com_prog = None
    if prog_social and not _es_no_puntuable(prog_social):
        if prog_social.startswith("sí") or prog_social.startswith("si"):
            s_com_prog = 0.0
        elif prog_social == "no":
            s_com_prog = 100.0

    org_com = get_val(
        ["organizacion_comunitaria", "participa_organizacion"],
        ["organización comunitaria", "organizacion comunitaria"],
    )
    s_com_org = None
    if org_com and not _es_no_puntuable(org_com):
        if org_com.startswith("sí") or org_com.startswith("si"):
            s_com_org = 0.0
        elif org_com == "no" or "no participa" in org_com:
            s_com_org = 100.0

    talleres = get_val(
        ["talleres_comunitarios", "actividades_comunitarias", "asiste_talleres"],
        ["talleres o actividades comunitarias", "actividades comunitarias"],
    )
    s_com_talleres = None
    if talleres and not _es_no_puntuable(talleres):
        if "no participa" in talleres or talleres in ["no", "ninguna", "ninguno"]:
            s_com_talleres = 100.0
        else:
            s_com_talleres = 0.0

    d7_comunitaria = promedio_ponderado([
        (0.30, s_com_prog),
        (0.35, s_com_org),
        (0.35, s_com_talleres),
    ])

    # =========================================================================
    # DIMENSIÓN 7: ANTECEDENTES LABORALES Y PREVISIONALES (Para Ficha Técnica)
    # =========================================================================
    lab = get_val(["actividad_laboral", "trabaja", "emprendimiento"], ["actividad laboral", "emprendimiento"])
    s_lab = None
    if lab and not _es_no_puntuable(lab):
        s_lab = 0.0 if (lab.startswith("sí") or lab.startswith("si")) else 60.0

    pen = get_val(["pensionado", "pension", "recibe_pension", "pensión"], ["pensión", "pension"])
    s_pen = None
    if pen and not _es_no_puntuable(pen):
        s_pen = 0.0 if (pen.startswith("sí") or pen.startswith("si")) else 100.0

    d_laboral = promedio_ponderado([
        (0.35, s_lab),
        (0.65, s_pen),
    ])

    # =========================================================================
    # DIMENSIÓN 8: ANTECEDENTES REDES DE APOYO (Peso Global: 15%)
    # =========================================================================
    indicadores_d8 = []
    s_vive_solo = None
    s_visitas_norm = None
    s_recibe_cuidados_norm = None

    convivientes = get_val(
        ["convivientes_cantidad", "cantidad_personas_hogar"],
        ["cantidad de personas que vive", "personas que viven en el hogar", "convivientes"],
    )
    if convivientes and not _es_no_puntuable(convivientes):
        nums = re.findall(r"\d+", convivientes)
        if "solo" in convivientes:
            indicadores_d8.append((5.0, 5.0))
            s_vive_solo = 100.0
        elif "con 1 persona" in convivientes:
            indicadores_d8.append((3.0, 5.0))
            s_vive_solo = 60.0
        elif "2 o más" in convivientes or "2 o mas" in convivientes:
            indicadores_d8.append((0.0, 5.0))
            s_vive_solo = 0.0
        elif nums:
            n = int(nums[0])
            if "conviviente" in row_lower and n == 0:
                indicadores_d8.append((5.0, 5.0))
                s_vive_solo = 100.0
            elif n <= 1:
                indicadores_d8.append((5.0, 5.0))
                s_vive_solo = 100.0
            elif n == 2:
                indicadores_d8.append((3.0, 5.0))
                s_vive_solo = 60.0
            else:
                indicadores_d8.append((0.0, 5.0))
                s_vive_solo = 0.0

    con_quien = get_val(
        ["con_quien_vive", "convivencia_detalle"],
        ["con quién vive", "con quien vive"],
    )
    if con_quien and not _es_no_puntuable(con_quien):
        if "solo" in con_quien:
            indicadores_d8.append((15.0, 15.0))
        elif "no familiar" in con_quien:
            indicadores_d8.append((10.0, 15.0))
        elif "cónyuge" in con_quien or "conyuge" in con_quien or "conviviente" in con_quien or "padre" in con_quien or "madre" in con_quien:
            indicadores_d8.append((5.0, 15.0))
        elif "sobrino" in con_quien or "otros familiares" in con_quien:
            indicadores_d8.append((3.0, 15.0))
        elif "nieto" in con_quien or "bisnieto" in con_quien or "hermano" in con_quien:
            indicadores_d8.append((2.0, 15.0))
        elif "hijo" in con_quien:
            indicadores_d8.append((0.0, 15.0))

    otra_60 = get_val(
        ["otra_persona_60", "vive_otro_mayor"],
        ["otra persona de 60", "persona mayor de 60"],
    )
    if otra_60 and not _es_no_puntuable(otra_60):
        if otra_60.startswith("sí") or otra_60.startswith("si"):
            indicadores_d8.append((0.0, 3.0))
        elif otra_60 == "no":
            indicadores_d8.append((3.0, 3.0))

    cuida_otro = get_val(
        ["cuida_persona", "cuidador_permanente", "cuida_a_alguien"],
        ["cuida o apoya de manera permanente"],
    )
    es_cuidador_permanente = False
    if cuida_otro and not _es_no_puntuable(cuida_otro):
        if cuida_otro.startswith("sí") or cuida_otro.startswith("si"):
            indicadores_d8.append((10.0, 10.0))
            es_cuidador_permanente = True
        elif cuida_otro == "no":
            indicadores_d8.append((0.0, 10.0))

    if es_cuidador_permanente:
        cred_cuidador = get_val(
            ["credencial_cuidador", "gestiono_credencial_cuidador"],
            ["credencial cuidador"],
        )
        if cred_cuidador and not _es_no_puntuable(cred_cuidador):
            if cred_cuidador.startswith("sí") or cred_cuidador.startswith("si"):
                indicadores_d8.append((0.0, 5.0))
            elif cred_cuidador == "no":
                indicadores_d8.append((5.0, 5.0))

    recibe_cuidados = get_val(
        ["recibe_cuidados", "recibe_ayuda"],
        ["recibe ayuda o cuidados"],
    )
    recibe_cuidados_si = False
    if recibe_cuidados and not _es_no_puntuable(recibe_cuidados):
        if recibe_cuidados.startswith("sí") or recibe_cuidados.startswith("si"):
            indicadores_d8.append((0.0, 5.0))
            recibe_cuidados_si = True
            s_recibe_cuidados_norm = 0.0
        elif recibe_cuidados == "no":
            indicadores_d8.append((5.0, 5.0))
            s_recibe_cuidados_norm = 100.0

    if recibe_cuidados_si:
        quien_cuida = get_val(
            ["recibe_cuidados_quien", "quien_brinda_cuidado"],
            ["quién le brinda principalmente", "quien le brinda principalmente"],
        )
        if quien_cuida and not _es_no_puntuable(quien_cuida):
            if "cónyuge" in quien_cuida or "conyuge" in quien_cuida or "conviviente" in quien_cuida or "hijo" in quien_cuida:
                indicadores_d8.append((0.0, 5.0))
            elif "nieto" in quien_cuida or "bisnieto" in quien_cuida or "hermano" in quien_cuida:
                indicadores_d8.append((1.0, 5.0))
            elif "sobrino" in quien_cuida or "otros familiares" in quien_cuida:
                indicadores_d8.append((2.0, 5.0))
            elif "padre" in quien_cuida or "madre" in quien_cuida:
                indicadores_d8.append((3.0, 5.0))
            elif "no familiar" in quien_cuida:
                indicadores_d8.append((5.0, 5.0))

    freq_visitas = get_val(
        ["frecuencia_visitas", "contacto_familiares"],
        ["frecuencia de visitas", "contacto con familiares"],
    )
    if freq_visitas and not _es_no_puntuable(freq_visitas):
        if "diario" in freq_visitas:
            indicadores_d8.append((0.0, 30.0))
            s_visitas_norm = 0.0
        elif "varias veces" in freq_visitas:
            indicadores_d8.append((3.0, 30.0))
            s_visitas_norm = 10.0
        elif "una vez por semana" in freq_visitas or "1 vez" in freq_visitas:
            indicadores_d8.append((8.0, 30.0))
            s_visitas_norm = 26.7
        elif "ocasionalmente" in freq_visitas:
            indicadores_d8.append((15.0, 30.0))
            s_visitas_norm = 50.0
        elif "nunca" in freq_visitas:
            indicadores_d8.append((30.0, 30.0))
            s_visitas_norm = 100.0

    d8_redes = None
    if indicadores_d8:
        suma_pts = sum(p for p, _ in indicadores_d8)
        suma_max = sum(m for _, m in indicadores_d8)
        if suma_max > 0:
            d8_redes = round((suma_pts / suma_max) * 100.0, 1)

    # =========================================================================
    # ETAPA 2: ÍNDICE GLOBAL NORMALIZADO (0 - 100) — SIN ALTERAR LÓGICA ACTUAL
    # =========================================================================
    puntaje_global = promedio_ponderado([
        (0.15, d4_social),
        (0.15, d5_salud),
        (0.15, d6_vivienda),
        (0.10, d7_comunitaria),
        (0.15, d8_redes),
    ])

    if puntaje_global is None:
        return None, "Sin evaluar", {}

    puntaje_global = round(puntaje_global, 1)

    if puntaje_global >= 75:
        nivel = "Vulnerabilidad Crítica"
    elif puntaje_global >= 50:
        nivel = "Vulnerabilidad Alta"
    elif puntaje_global >= 25:
        nivel = "Vulnerabilidad Moderada"
    else:
        nivel = "Vulnerabilidad Baja"

    # =========================================================================
    # MODELO FICHA TÉCNICA INDIVIDUAL: 3 SUBÍNDICES DE RIESGO ESPECÍFICOS
    # =========================================================================
    # A. Índice de Necesidad de Apoyo Social Inmediato (Salud, Social y Redes de Apoyo)
    idx_apoyo_inmediato = promedio_ponderado([
        (0.35, d8_redes),
        (0.35, d5_salud),
        (0.30, d4_social),
    ])

    # B. Índice de Riesgo de Pérdida de Autonomía (Salud, Vivienda y Redes de Apoyo + Edad)
    idx_perdida_autonomia = promedio_ponderado([
        (0.45, d5_salud),
        (0.25, d6_vivienda),
        (0.20, d8_redes),
        (0.10, s_edad_riesgo),
    ])

    # C. Índice de Inseguridad Material (Vivienda, Caracterización Social y Previsión/Laboral)
    idx_inseguridad_material = promedio_ponderado([
        (0.45, d6_vivienda),
        (0.40, d4_social),
        (0.15, d_laboral),
    ])

    # =========================================================================
    # IDENTIFICACIÓN DE RIESGO SOCIAL PREDOMINANTE (SEGÚN LOS 3 ÍNDICES DE PATY)
    # =========================================================================
    orientaciones_indices = {
        "Necesidad de Apoyo Social Inmediato": (
            "Identifica situaciones que requieren atención o intervención prioritaria "
            "en salud, caracterización social y redes de apoyo."
        ),
        "Riesgo de Pérdida de Autonomía": (
            "Identifica condiciones que comprometen la capacidad de la persona mayor "
            "para desenvolverse de manera independiente en su vida diaria y entorno."
        ),
        "Inseguridad Material": (
            "Identifica condiciones económicas, habitacionales y sociales que afectan "
            "la calidad de vida y la satisfacción de necesidades básicas."
        ),
    }

    candidatos_indices = [
        ("Necesidad de Apoyo Social Inmediato", idx_apoyo_inmediato),
        ("Riesgo de Pérdida de Autonomía", idx_perdida_autonomia),
        ("Inseguridad Material", idx_inseguridad_material),
    ]
    validos_indices = [(nombre, pts) for nombre, pts in candidatos_indices if pts is not None]
    validos_indices.sort(key=lambda x: x[1], reverse=True)

    if validos_indices and validos_indices[0][1] > 0:
        riesgo_predominante, pts_principal = validos_indices[0]
        orientacion_sugerida = orientaciones_indices[riesgo_predominante]
    else:
        riesgo_predominante = "Sin riesgo social predominante"
        pts_principal = 0.0
        orientacion_sugerida = (
            "Condiciones estables sin riesgo predominante detectado; mantener "
            "vinculación comunitaria y monitoreo preventivo."
        )

    # Alertas específicas automáticas
    alertas = []
    if s_vive_solo == 100.0 and (s_visitas_norm or 0) >= 50.0:
        alertas.append("Posible aislamiento o abandono social (vive solo/a con visitas escasas o nulas).")
    if (d5_salud or 0) >= 60.0:
        alertas.append("Riesgo sanitario elevado: requiere revisión médica o apoyo en tratamiento/ayudas técnicas.")
    if (d6_vivienda or 0) >= 60.0:
        alertas.append("Precariedad habitacional o riesgo eléctrico/sanitario en la vivienda.")
    if (s_alim_freq or 0) >= 60.0 or (s_alim_car or 0) >= 60.0:
        alertas.append("Inseguridad alimentaria detectada en frecuencia o calidad de alimentación.")

    detalle_tecnico = {
        "D1_Territorial": territorio_info,
        "D2_Persona_Mayor": {
            "edad": edad_num,
            "riesgo_etario": s_edad_riesgo,
        },
        "D3_Salud": d5_salud,
        "D4_Laboral": d_laboral,
        "D5_Participacion_Comunitaria": d7_comunitaria,
        "D6_Vivienda": d6_vivienda,
        "D7_Social": d4_social,
        "D8_Redes_Apoyo": d8_redes,
        "D4_Social": d4_social,
        "D5_Salud": d5_salud,
        "D7_Comunitaria": d7_comunitaria,
        "subindices": {
            "apoyo_social_inmediato": idx_apoyo_inmediato,
            "perdida_autonomia": idx_perdida_autonomia,
            "inseguridad_material": idx_inseguridad_material,
        },
        "vulnerabilidad_principal": {
            "dimension": riesgo_predominante,
            "puntaje": pts_principal,
            "accion_sugerida": orientacion_sugerida,
            "ranking_indices": [
                {"indice": nom, "puntaje": pts} for nom, pts in validos_indices
            ],
        },
        "alertas_tecnicas": alertas,
    }

    return puntaje_global, nivel, detalle_tecnico