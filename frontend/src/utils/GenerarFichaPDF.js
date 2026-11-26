// Convierte texto Unicode a codificación compatible con fuentes estándar PDF (WinAnsi / Latin-1)
function toWinAnsi(texto) {
  return String(texto ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 32 && code <= 255) return ch;
      if (ch === '\n' || ch === '\r' || ch === '\t') return ' ';
      return '';
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfEscape(texto) {
  return toWinAnsi(texto)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function dividirLineas(texto, maxChars) {
  const limpio = toWinAnsi(texto);
  if (!limpio) return ['No informa'];
  const palabras = limpio.split(' ');
  const lineas = [];
  let actual = '';

  for (const palabra of palabras) {
    if (!actual) {
      actual = palabra;
    } else if (actual.length + 1 + palabra.length <= maxChars) {
      actual += ' ' + palabra;
    } else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

function buscarEnDetalle(det, exactas = [], parciales = []) {
  if (!det || typeof det !== 'object') return null;
  const entries = Object.entries(det);

  for (const k of exactas) {
    const kl = k.toLowerCase();
    for (const [rk, rv] of entries) {
      if (rk.trim().toLowerCase() === kl && rv !== null && rv !== undefined && String(rv).trim() !== '') {
        return rv;
      }
    }
  }

  for (const p of parciales) {
    const pl = p.toLowerCase();
    for (const [rk, rv] of entries) {
      if (rk.trim().toLowerCase().includes(pl) && rv !== null && rv !== undefined && String(rv).trim() !== '') {
        return rv;
      }
    }
  }

  return null;
}

function fmtVal(val) {
  if (val === null || val === undefined || val === '') return 'No informa';
  if (Array.isArray(val)) {
    const limpios = val.map((x) => String(x).trim()).filter(Boolean);
    return limpios.length > 0 ? limpios.join(', ') : 'No informa';
  }
  const str = String(val).trim();
  if (!str || str.toLowerCase() === 'nan' || str.toLowerCase() === 'none') return 'No informa';
  return str;
}

export function descargarFichaPdf(vecino) {
  const d = vecino?.encuesta_detalle || {};
  const ft = vecino?.ficha_tecnica || {};
  const sub = ft?.subindices || {};
  const vp = ft?.vulnerabilidad_principal || {};
  const alertas = Array.isArray(ft?.alertas_tecnicas) ? ft.alertas_tecnicas : [];
  const fechaEmision = new Date().toLocaleDateString('es-CL');

  const getC = (exactas, parciales = []) => fmtVal(buscarEnDetalle(d, exactas, parciales));
  const fmtPct = (val) => (val !== null && val !== undefined ? `${val}%` : 'Sin datos');

  const paginas = [[]];
  let y = 760;

  const nuevaPagina = () => {
    paginas.push([]);
    y = 780;
  };

  const verificarSalto = (alturaNecesaria = 22) => {
    if (y - alturaNecesaria < 55) {
      nuevaPagina();
    }
  };

  const escribirTexto = (texto, x, posY, { bold = false, size = 9.5, color = '0.18 0.22 0.28' } = {}) => {
    const font = bold ? '/F2' : '/F1';
    paginas[paginas.length - 1].push(
      `BT ${color} rg ${font} ${size} Tf 1 0 0 1 ${x} ${posY} Tm (${pdfEscape(texto)}) Tj ET`
    );
  };

  const dibujarRect = (x, posY, w, h, fillColor) => {
    paginas[paginas.length - 1].push(`${fillColor} rg ${x} ${posY} ${w} ${h} re f`);
  };

  const dibujarLinea = (x1, y1, x2, y2, strokeColor = '0.80 0.84 0.88') => {
    paginas[paginas.length - 1].push(`${strokeColor} RG 0.8 w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const agregarSeccion = (titulo) => {
    verificarSalto(32);
    y -= 8;
    escribirTexto(titulo, 45, y, { bold: true, size: 10.8, color: '0.17 0.42 0.69' });
    y -= 4;
    dibujarLinea(45, y, 550, y, '0.75 0.82 0.90');
    y -= 13;
  };

  const agregarCampo = (etiqueta, valor) => {
    const lineas = dividirLineas(valor, 66);
    verificarSalto(lineas.length * 12.5 + 3);
    escribirTexto(`${etiqueta}:`, 45, y, { bold: true, size: 9.2, color: '0.15 0.18 0.22' });
    lineas.forEach((linea, idx) => {
      escribirTexto(linea, 195, y - idx * 12, { bold: false, size: 9.2, color: '0.22 0.26 0.31' });
    });
    y -= lineas.length * 12 + 3;
  };

  // Encabezado Institucional
  dibujarRect(0, 772, 595, 70, '0.24 0.59 0.21');
  escribirTexto('ILUSTRE MUNICIPALIDAD DE LA GRANJA - DIDECO', 45, 814, {
    bold: true,
    size: 13,
    color: '1 1 1'
  });
  escribirTexto('Ficha Resumen Individual de Riesgo Social - Personas Mayores (IVPM)', 45, 795, {
    bold: false,
    size: 9.8,
    color: '0.94 0.98 0.94'
  });
  escribirTexto(`Emitido: ${fechaEmision}`, 465, 795, {
    bold: false,
    size: 9,
    color: '0.94 0.98 0.94'
  });

  y = 744;

  escribirTexto(vecino.nombre || 'SIN NOMBRE', 45, y, { bold: true, size: 13.5, color: '0.10 0.13 0.18' });
  y -= 16;
  const ivpmTexto =
    vecino.ivpm_score !== null && vecino.ivpm_score !== undefined
      ? `${vecino.ivpm_score} / 100 pts`
      : 'N/A';
  escribirTexto(
    `RUT: ${vecino.rut || 'SIN RUT'}   |   Nivel IVPM: ${vecino.nivel_riesgo || 'Sin evaluar'} (${ivpmTexto})`,
    45,
    y,
    { bold: true, size: 10, color: '0.75 0.22 0.17' }
  );
  y -= 8;

  // Cálculo de Riesgo Social Predominante según los 3 índices de Paty (sin derivación)
  const candidatosRiesgo = [
    {
      nombre: 'Necesidad de Apoyo Social Inmediato',
      puntaje: sub.apoyo_social_inmediato,
      orientacion:
        'Identifica situaciones que requieren atencion o intervencion prioritaria en salud, caracterizacion social y redes de apoyo.'
    },
    {
      nombre: 'Riesgo de Perdida de Autonomia',
      puntaje: sub.perdida_autonomia,
      orientacion:
        'Identifica condiciones que comprometen la capacidad de la persona mayor para desenvolverse de manera independiente en su vida diaria y entorno.'
    },
    {
      nombre: 'Inseguridad Material',
      puntaje: sub.inseguridad_material,
      orientacion:
        'Identifica condiciones economicas, habitacionales y sociales que afectan la calidad de vida y la satisfaccion de necesidades basicas.'
    }
  ].filter((x) => x.puntaje !== null && x.puntaje !== undefined);

  candidatosRiesgo.sort((a, b) => b.puntaje - a.puntaje);
  const riesgoTop =
    candidatosRiesgo[0] ||
    (vp.dimension
      ? { nombre: vp.dimension, puntaje: vp.puntaje ?? 0, orientacion: vp.accion_sugerida }
      : null);

  if (riesgoTop) {
    agregarSeccion('Riesgo Social Predominante');
    agregarCampo('Riesgo Predominante', `${riesgoTop.nombre} (${riesgoTop.puntaje}% de riesgo)`);
    if (riesgoTop.orientacion) {
      agregarCampo('Orientacion Tecnica', riesgoTop.orientacion);
    }

    if (alertas.length > 0) {
      alertas.forEach((alerta, i) => {
        agregarCampo(`Alerta Prioritaria ${i + 1}`, alerta);
      });
    }
  }

  // 1. Caracterización Territorial
  agregarSeccion('1. Caracterizacion Territorial');
  agregarCampo('Territorio / Franja', vecino.franja || getC(['franja'], ['franja']));
  agregarCampo('Unidad Vecinal / Villa', vecino.unidad_vecinal || getC(['unidad_vecinal', 'villa'], ['unidad vecinal', 'villa']));
  agregarCampo('Direccion', vecino.direccion || getC(['direccion'], ['dirección completa', 'direccion completa']));
  agregarCampo('Estado de Visita', vecino.hallazgo || getC(['hallazgo'], ['hallazgo']));

  // 2. Antecedentes de la Persona Mayor
  agregarSeccion('2. Antecedentes de la Persona Mayor');
  agregarCampo('Edad y Genero', `${vecino.edad ? `${vecino.edad} años` : getC(['edad'], ['5) edad'])} - ${getC(['genero'], ['6) género', '6) genero'])}`);
  agregarCampo('Telefono PM', getC(['pm_telefono'], ['3) número de teléfono', '3) numero de telefono']));
  agregarCampo('Contacto Emergencia', getC(['contacto_emergencia'], ['4) número de emergencia', '4) numero de emergencia']));

  // 3. Antecedentes de Salud y Funcionalidad
  agregarSeccion(`3. Antecedentes de Salud y Funcionalidad (${fmtPct(ft.D3_Salud ?? ft.D5_Salud)})`);
  agregarCampo('Centro de Salud', `${getC(['salud_centro_nombre'], ['12) ¿en qué centro'])} (${getC(['salud_centro_comuna'], ['13) comuna'])})`);
  agregarCampo('Patologias', `${getC(['patologias'], ['15) ¿cuál(es) de las siguientes'])}${d.patologias_otra ? ` (${d.patologias_otra})` : ''}`);
  agregarCampo('Tratamiento Medico', getC(['patologias_tratamiento'], ['16) ¿actualmente está tratando']));
  agregarCampo('Discapacidad / Cred.', `${getC(['discapacidad_aplica'], ['18) ¿presenta alguna discapacidad'])} (${getC(['discapacidad_tipo'], ['19) ¿tipo de discapacidad'])} - Cred: ${getC(['discapacidad_credencial'], ['20) ¿tiene su credencial'])})`);
  agregarCampo('Ayuda Tecnica', `${getC(['ayuda_tecnica_aplica'], ['22) utiliza o requiere'])} (${getC(['ayuda_tecnica_detalle'], ['23) ¿cuál?'])})`);

  // 4. Antecedentes Laborales y Previsionales
  agregarSeccion(`4. Antecedentes Laborales y Previsionales (${fmtPct(ft.D4_Laboral)})`);
  agregarCampo('Actividad Laboral', getC(['actividad_laboral'], ['44) ¿actualmente realiza']));
  agregarCampo('Pension', `${getC(['pensionado', 'pension'], ['47) se encuentra pensionado'])} (${getC(['pension_tipo'], ['48) indique el tipo de pensión'])})`);
  agregarCampo('Ingreso / Monto', getC(['ingreso_mensual', 'pension_monto'], ['46) ingreso mensual', '49) ¿cuál es el monto']));

  // 5. Participación Comunitaria
  agregarSeccion(`5. Participacion Comunitaria (${fmtPct(ft.D5_Participacion_Comunitaria ?? ft.D7_Comunitaria)})`);
  agregarCampo('Programas Sociales', `${getC(['programa_social'], ['50) ¿participa de algún programa'])} (${getC(['programa_social_detalle'], ['51) ¿cuál?'])})`);
  agregarCampo('Organizaciones', `${getC(['organizacion_comunitaria'], ['52) ¿participa de alguna organización'])} (${getC(['organizacion_comunitaria_detalle'], ['53) ¿cuál?'])})`);
  agregarCampo('Talleres / Actividades', getC(['talleres_comunitarios'], ['54) ¿asiste a talleres']));

  // 6. Caracterización de Vivienda
  agregarSeccion(`6. Caracterizacion de Vivienda (${fmtPct(ft.D6_Vivienda)})`);
  agregarCampo('Situacion Habitacional', getC(['situacion_habitacional'], ['34) ¿cuál es su situación habitacional']));
  agregarCampo('Material Predominante', getC(['material_predominante'], ['36) ¿cuál es el material predominante']));
  agregarCampo('Estado Vivienda', getC(['estado_vivienda'], ['40) ¿cómo considera el estado general']));
  agregarCampo('Revision Electrica', getC(['revision_electrica'], ['37) ¿cuándo fue la última vez']));

  // 7. Caracterización Social
  agregarSeccion(`7. Caracterizacion Social (${fmtPct(ft.D7_Social ?? ft.D4_Social)})`);
  agregarCampo('Tramo RSH', vecino.rsh || getC(['tramo_rsh', 'rsh_tramo', 'rsh'], ['10) tramo del rsh']));
  agregarCampo('Alimentacion Diaria', getC(['alimentacion_frecuencia'], ['41) ¿cuántas veces al día']));
  agregarCampo('Calidad Alimentaria', getC(['alimentacion_caracteristicas'], ['42) en qué consiste su alimentación']));
  agregarCampo('Calefaccion y Abrigo', getC(['calefaccion'], ['43) para calefaccionarse y abrigarse']));

  // 8. Antecedentes de Redes de Apoyo
  agregarSeccion(`8. Antecedentes de Redes de Apoyo (${fmtPct(ft.D8_Redes_Apoyo)})`);
  agregarCampo('Convivientes Hogar', `${getC(['convivientes_cantidad'], ['24) indique la cantidad de personas'])} (${getC(['con_quien_vive'], ['25) ¿con quién(es) vive'])})`);
  agregarCampo('Frecuencia Visitas', getC(['frecuencia_visitas'], ['33) ¿con qué frecuencia recibe visitas']));
  agregarCampo('Recibe Cuidados', getC(['recibe_cuidados'], ['31) ¿recibe ayuda']));
  agregarCampo('Cuida a Otra Persona', getC(['cuida_persona'], ['28) ¿actualmente cuida']));

  // Observaciones de Campo
  agregarSeccion('Observaciones de Campo');
  const obsRaw = getC(['observaciones'], ['55) registrar información adicional']);
  const obs = obsRaw !== 'No informa' ? obsRaw : (vecino.observaciones || 'Sin observaciones registradas.');
  const lineasObs = dividirLineas(`"${obs}"`, 84);
  verificarSalto(lineasObs.length * 13 + 10);
  lineasObs.forEach((linea, idx) => {
    escribirTexto(linea, 45, y - idx * 13, { bold: false, size: 9.5, color: '0.20 0.24 0.29' });
  });

  // Pie de página en cada hoja
  const totalPaginas = paginas.length;
  paginas.forEach((comandos, idx) => {
    comandos.push('0.82 0.85 0.88 RG 0.6 w 45 42 m 550 42 l S');
    comandos.push(
      `BT 0.45 0.50 0.55 rg /F1 8.5 Tf 1 0 0 1 45 28 Tm (Ficha Resumen Individual de Riesgo Social - DIDECO La Granja) Tj ET`
    );
    comandos.push(
      `BT 0.45 0.50 0.55 rg /F1 8.5 Tf 1 0 0 1 495 28 Tm (Pagina ${idx + 1} de ${totalPaginas}) Tj ET`
    );
  });

  // Ensamblar binario PDF 1.4
  const objetos = [];
  const agregarObj = (contenido) => {
    objetos.push(contenido);
    return objetos.length;
  };

  const catalogId = agregarObj('<< /Type /Catalog /Pages 2 0 R >>');
  const pagesId = agregarObj('');
  const fontRegularId = agregarObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  );
  const fontBoldId = agregarObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  );

  const pageIds = [];
  for (const comandos of paginas) {
    const stream = comandos.join('\n');
    const streamId = agregarObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = agregarObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${streamId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objetos[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];

  objetos.forEach((obj, idx) => {
    offsets.push(pdf.length);
    pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objetos.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const nombreLimpio = (vecino.nombre || 'Vecino')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_');

  const link = document.createElement('a');
  link.href = url;
  link.download = `Ficha_Resumen_IVPM_${nombreLimpio}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}