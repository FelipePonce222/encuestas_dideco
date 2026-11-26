import React from 'react';

function formatearValor(val) {
  if (val === null || val === undefined || val === '') return 'No informa';
  if (Array.isArray(val)) {
    const limpios = val.map((x) => String(x).trim()).filter(Boolean);
    return limpios.length > 0 ? limpios.join(', ') : 'No informa';
  }
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  const str = String(val).trim();
  if (!str || str.toLowerCase() === 'nan' || str.toLowerCase() === 'none') return 'No informa';
  return str;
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

function obtenerRiesgoPredominante(ft) {
  const sub = ft?.subindices || {};
  const candidatos = [
    {
      nombre: 'Necesidad de Apoyo Social Inmediato',
      puntaje: sub.apoyo_social_inmediato,
      orientacion:
        'Identifica situaciones que requieren atención o intervención prioritaria en salud, caracterización social y redes de apoyo.'
    },
    {
      nombre: 'Riesgo de Pérdida de Autonomía',
      puntaje: sub.perdida_autonomia,
      orientacion:
        'Identifica condiciones que comprometen la capacidad de la persona mayor para desenvolverse de manera independiente en su vida diaria y entorno.'
    },
    {
      nombre: 'Inseguridad Material',
      puntaje: sub.inseguridad_material,
      orientacion:
        'Identifica condiciones económicas, habitacionales y sociales que afectan la calidad de vida y la satisfacción de necesidades básicas.'
    }
  ].filter((item) => item.puntaje !== null && item.puntaje !== undefined);

  if (candidatos.length > 0) {
    candidatos.sort((a, b) => b.puntaje - a.puntaje);
    return candidatos[0];
  }

  const vp = ft?.vulnerabilidad_principal || {};
  if (vp.dimension) {
    return {
      nombre: vp.dimension,
      puntaje: vp.puntaje ?? 0,
      orientacion: vp.accion_sugerida || ''
    };
  }
  return null;
}

export default function DetalleFichaCompleta({ vecino }) {
  if (!vecino) return null;

  const det = vecino.encuesta_detalle || {};
  const ft = vecino.ficha_tecnica || {};
  const riesgoTop = obtenerRiesgoPredominante(ft);
  const alertas = Array.isArray(ft.alertas_tecnicas) ? ft.alertas_tecnicas : [];

  const getCampo = (exactas, parciales = []) => {
    const val = buscarEnDetalle(det, exactas, parciales);
    return formatearValor(val);
  };

  const fmtPct = (pts) => (pts !== null && pts !== undefined ? `${pts}%` : 'Sin datos');

  const centroSalud = getCampo(['salud_centro_nombre'], ['12) ¿en qué centro de salud', 'centro de salud se atiende']);
  const comunaSalud = getCampo(['salud_centro_comuna'], ['13) comuna del centro']);
  const centroSaludTexto =
    centroSalud !== 'No informa' && comunaSalud !== 'No informa'
      ? `${centroSalud} (${comunaSalud})`
      : centroSalud;

  const discAplica = getCampo(['discapacidad_aplica'], ['18) ¿presenta alguna discapacidad']);
  const discTipo = getCampo(['discapacidad_tipo'], ['19) ¿tipo de discapacidad']);
  const discCred = getCampo(['discapacidad_credencial'], ['20) ¿tiene su credencial de discapacidad']);
  const discTexto =
    discAplica.toLowerCase().startsWith('sí') || discAplica.toLowerCase().startsWith('si')
      ? `${discTipo !== 'No informa' ? discTipo : 'Sí'} — Credencial: ${discCred}`
      : discAplica;

  const ayudaAplica = getCampo(['ayuda_tecnica_aplica'], ['22) utiliza o requiere de ayuda técnica']);
  const ayudaDet = getCampo(['ayuda_tecnica_detalle'], ['23) ¿cuál?']);
  const ayudaTexto =
    ayudaDet !== 'No informa' && ayudaAplica !== 'No informa' ? `${ayudaAplica} (${ayudaDet})` : ayudaAplica;

  const progAplica = getCampo(['programa_social'], ['50) ¿participa de algún programa social']);
  const progDet = getCampo(['programa_social_detalle'], ['51) ¿cuál?']);
  const progTexto =
    progDet !== 'No informa' && progAplica.toLowerCase().startsWith('sí') ? `${progAplica} (${progDet})` : progAplica;

  const orgAplica = getCampo(['organizacion_comunitaria'], ['52) ¿participa de alguna organización']);
  const orgDet = getCampo(['organizacion_comunitaria_detalle'], ['53) ¿cuál?']);
  const orgTexto =
    orgDet !== 'No informa' && orgAplica.toLowerCase().startsWith('sí') ? `${orgAplica} (${orgDet})` : orgAplica;

  const penAplica = getCampo(['pensionado', 'pension'], ['47) se encuentra pensionado']);
  const penTipo = getCampo(['pension_tipo'], ['48) indique el tipo de pensión']);
  const penTexto =
    penTipo !== 'No informa' && penAplica.toLowerCase().startsWith('sí') ? `${penAplica} (${penTipo})` : penAplica;

  const obsTexto =
    getCampo(['observaciones'], ['55) registrar información adicional']) !== 'No informa'
      ? getCampo(['observaciones'], ['55) registrar información adicional'])
      : vecino.observaciones || 'Sin observaciones registradas.';

  return (
    <div className="ficha-detalle-box">
      {/* BLOQUE RIESGO SOCIAL PREDOMINANTE (ORIENTACIÓN TÉCNICA SIN DERIVACIÓN) */}
      {riesgoTop && (
        <div
          style={{
            padding: '14px 16px',
            backgroundColor: '#ebf8ff',
            borderLeft: '4px solid #2b6cb0',
            borderRadius: '8px',
            marginBottom: '18px'
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '6px'
            }}
          >
            <strong style={{ color: '#1a365d', fontSize: '15px' }}>
              🎯 Riesgo Social Predominante: {riesgoTop.nombre}
            </strong>
            <span
              style={{
                backgroundColor: '#2b6cb0',
                color: '#ffffff',
                padding: '3px 10px',
                borderRadius: '999px',
                fontSize: '12.5px',
                fontWeight: 'bold'
              }}
            >
              {riesgoTop.puntaje}% de riesgo
            </span>
          </div>

          {riesgoTop.orientacion && (
            <p style={{ margin: '4px 0 0 0', fontSize: '13.5px', color: '#2d3748' }}>
              <strong>📋 Orientación técnica:</strong> {riesgoTop.orientacion}
            </p>
          )}

          {alertas.length > 0 && (
            <div
              style={{
                marginTop: '10px',
                padding: '8px 12px',
                backgroundColor: '#fff5f5',
                borderRadius: '6px',
                border: '1px solid #feb2b2'
              }}
            >
              <strong style={{ color: '#9b2c2c', fontSize: '12.5px' }}>⚠️ Alertas Prioritarias:</strong>
              <ul style={{ margin: '4px 0 0 18px', padding: 0, fontSize: '12.5px', color: '#742a2a' }}>
                {alertas.map((al, i) => (
                  <li key={i}>{al}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* 1. CARACTERIZACIÓN TERRITORIAL */}
      <h4>📍 1. Caracterización Territorial</h4>
      <p><strong>Territorio / Franja:</strong> {vecino.franja || getCampo(['franja'], ['franja'])}</p>
      <p><strong>Unidad Vecinal / Villa:</strong> {vecino.unidad_vecinal || getCampo(['unidad_vecinal', 'villa'], ['unidad vecinal', 'villa'])}</p>
      <p><strong>Dirección:</strong> {vecino.direccion || getCampo(['direccion'], ['dirección completa', 'direccion completa'])}</p>
      <p><strong>Estado de Visita:</strong> {vecino.hallazgo || getCampo(['hallazgo'], ['hallazgo'])}</p>

      {/* 2. ANTECEDENTES DE LA PERSONA MAYOR */}
      <h4>👤 2. Antecedentes de la Persona Mayor</h4>
      <p><strong>Edad y Género:</strong> {vecino.edad ? `${vecino.edad} años` : getCampo(['edad'], ['5) edad'])} — {getCampo(['genero'], ['6) género', '6) genero'])}</p>
      <p><strong>Teléfono Persona Mayor:</strong> {getCampo(['pm_telefono'], ['3) número de teléfono', '3) numero de telefono'])}</p>
      <p><strong>Contacto de Emergencia:</strong> {getCampo(['contacto_emergencia'], ['4) número de emergencia', '4) numero de emergencia'])}</p>

      {/* 3. ANTECEDENTES DE SALUD Y FUNCIONALIDAD */}
      <h4>🩺 3. Antecedentes de Salud y Funcionalidad ({fmtPct(ft.D3_Salud ?? ft.D5_Salud)})</h4>
      <p><strong>Centro de Salud:</strong> {centroSaludTexto}</p>
      <p>
        <strong>Patologías:</strong> {getCampo(['patologias'], ['15) ¿cuál(es) de las siguientes patologías', 'patologías de salud presenta'])}
        {det.patologias_otra ? ` (${det.patologias_otra})` : ''}
      </p>
      <p><strong>Tratamiento Médico:</strong> {getCampo(['patologias_tratamiento'], ['16) ¿actualmente está tratando', 'tratando su(s) patología'])}</p>
      <p><strong>Discapacidad / Credencial:</strong> {discTexto}</p>
      <p><strong>Ayuda Técnica:</strong> {ayudaTexto}</p>

      {/* 4. ANTECEDENTES LABORALES Y PREVISIONALES */}
      <h4>💼 4. Antecedentes Laborales y Previsionales ({fmtPct(ft.D4_Laboral)})</h4>
      <p><strong>Actividad Laboral:</strong> {getCampo(['actividad_laboral'], ['44) ¿actualmente realiza alguna actividad laboral'])}</p>
      <p><strong>Pensión:</strong> {penTexto}</p>
      <p><strong>Ingreso / Monto Pensión:</strong> {getCampo(['ingreso_mensual', 'pension_monto'], ['46) ingreso mensual', '49) ¿cuál es el monto'])}</p>

      {/* 5. PARTICIPACIÓN COMUNITARIA */}
      <h4>🤝 5. Participación Comunitaria ({fmtPct(ft.D5_Participacion_Comunitaria ?? ft.D7_Comunitaria)})</h4>
      <p><strong>Programas Sociales / Municipales:</strong> {progTexto}</p>
      <p><strong>Organizaciones Comunitarias:</strong> {orgTexto}</p>
      <p><strong>Talleres o Actividades:</strong> {getCampo(['talleres_comunitarios'], ['54) ¿asiste a talleres o actividades'])}</p>

      {/* 6. CARACTERIZACIÓN DE VIVIENDA */}
      <h4>🏠 6. Caracterización de Vivienda ({fmtPct(ft.D6_Vivienda)})</h4>
      <p><strong>Situación Habitacional:</strong> {getCampo(['situacion_habitacional'], ['34) ¿cuál es su situación habitacional'])}</p>
      <p><strong>Material Predominante:</strong> {getCampo(['material_predominante'], ['36) ¿cuál es el material predominante'])}</p>
      <p><strong>Estado General de Vivienda:</strong> {getCampo(['estado_vivienda'], ['40) ¿cómo considera el estado general'])}</p>
      <p><strong>Revisión Eléctrica:</strong> {getCampo(['revision_electrica'], ['37) ¿cuándo fue la última vez que se realizó una revisión al sistema eléctrico'])}</p>

      {/* 7. CARACTERIZACIÓN SOCIAL */}
      <h4>📊 7. Caracterización Social ({fmtPct(ft.D7_Social ?? ft.D4_Social)})</h4>
      <p><strong>Registro Social de Hogares (RSH):</strong> {vecino.rsh || getCampo(['tramo_rsh', 'rsh_tramo', 'rsh'], ['10) tramo del rsh'])}</p>
      <p><strong>Alimentación (veces al día):</strong> {getCampo(['alimentacion_frecuencia'], ['41) ¿cuántas veces al día se alimenta'])}</p>
      <p><strong>Calidad Alimentaria:</strong> {getCampo(['alimentacion_caracteristicas'], ['42) en qué consiste su alimentación'])}</p>
      <p><strong>Calefacción y Abrigo:</strong> {getCampo(['calefaccion'], ['43) para calefaccionarse y abrigarse'])}</p>

      {/* 8. ANTECEDENTES DE REDES DE APOYO */}
      <h4>❤️ 8. Antecedentes de Redes de Apoyo ({fmtPct(ft.D8_Redes_Apoyo)})</h4>
      <p><strong>Convivientes en el Hogar:</strong> {getCampo(['convivientes_cantidad'], ['24) indique la cantidad de personas'])} ({getCampo(['con_quien_vive'], ['25) ¿con quién(es) vive'])})</p>
      <p><strong>Frecuencia de Visitas:</strong> {getCampo(['frecuencia_visitas'], ['33) ¿con qué frecuencia recibe visitas'])}</p>
      <p><strong>¿Recibe Cuidados?:</strong> {getCampo(['recibe_cuidados'], ['31) ¿recibe ayuda o cuidados'])}</p>
      <p><strong>¿Cuida a Otra Persona?:</strong> {getCampo(['cuida_persona'], ['28) ¿actualmente cuida o apoya'])}</p>

      {/* OBSERVACIONES DE CAMPO */}
      <h4>📝 Observaciones de Campo</h4>
      <div className="ficha-observaciones-box">"{obsTexto}"</div>
    </div>
  );
}