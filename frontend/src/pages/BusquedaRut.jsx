import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/navbar';
import Footer from '../components/footer';
import DetalleFichaCompleta from '../components/DetalleFichaCompleta';
import { apiFetch } from '../api';
import { descargarFichaPdf } from '../utils/GenerarFichaPDF';
import './BusquedaRut.css';

export default function BusquedaRut() {
  const navigate = useNavigate();
  const [rutBusqueda, setRutBusqueda] = useState('');
  const [vecino, setVecino] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mostrarDetalle, setMostrarDetalle] = useState(false);

  const handleBuscar = async (e) => {
    e.preventDefault();
    if (!rutBusqueda.trim()) return;

    setCargando(true);
    setError('');
    setVecino(null);
    setMostrarDetalle(false);

    try {
      const response = await apiFetch(`http://localhost:5000/api/vecino/${rutBusqueda.trim()}`);
      
      if (response.status === 401) {
        throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      }

      if (!response.ok) {
        throw new Error('Vecino no encontrado en los registros.');
      }

      const data = await response.json();
      setVecino(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  const getNivelColor = (nivel) => {
    switch (nivel) {
      case 'Vulnerabilidad Crítica': return '#e53e3e';
      case 'Vulnerabilidad Alta': return '#dd6b20';
      case 'Vulnerabilidad Moderada': return '#d69e2e';
      case 'Vulnerabilidad Baja': return '#38a169';
      default: return '#718096';
    }
  };

  const formatearRSH = (ficha, det) => {
    if (ficha?.rsh) return ficha.rsh;

    const aplica = det.rsh_aplica || det.rsh_tiene || det.tiene_rsh;
    const tramo = det.rsh_tramo || det.tramo_rsh || det.rsh_porcentaje || det.porcentaje_rsh;
    if (aplica && tramo) {
      return aplica === 'Sí' ? `${tramo}` : `${aplica} (${tramo})`;
    }

    const directo =
      det.rsh ||
      det.registro_social_hogares ||
      det.registro_social ||
      det.calificacion_socioeconomica ||
      tramo ||
      aplica;
    if (directo) return String(directo);

    const entradasRsh = Object.entries(det || {})
      .filter(([k, v]) => /rsh|registro\s*social/i.test(k) && v !== null && String(v).trim() !== '')
      .map(([, v]) => String(v).trim());

    if (entradasRsh.length > 1) {
      return Array.from(new Set(entradasRsh)).join(' — ');
    }
    if (entradasRsh.length === 1) return entradasRsh[0];

    return 'No registrado';
  };

  const detalle = vecino?.encuesta_detalle || {};
  const rshTexto = vecino ? formatearRSH(vecino, detalle) : 'No registrado';

  return (
    <div className="busqueda-container">
      <Navbar />
      <div className="dashboard-action-bar">
        <button className="dashboard-action-btn" onClick={() => navigate('/nueva-encuesta')}>
          Nueva Encuesta
        </button>
        <button className="dashboard-action-btn" onClick={() => navigate('/informes')}>
          Informes
        </button>
        <button className="dashboard-action-btn" onClick={() => navigate('/graficos')}>
          Gráficos
        </button>
        <button
          className="dashboard-action-btn"
          onClick={() => window.open('https://www.municipalidadlagranja.cl/', '_blank')}
        >
          Municipalidad
        </button>
      </div>

      <main className="busqueda-main">
        <div className="busqueda-card">
          <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'flex-start' }}>
            <button 
              type="button"
              onClick={() => navigate('/dashboard')} 
              style={{
                padding: '8px 16px',
                cursor: 'pointer',
                borderRadius: '6px',
                border: '1px solid #ccc',
                background: '#f8f9fa',
                fontWeight: 'bold',
                color: '#495057'
              }}
            >
              ⬅ Volver
            </button>
          </div>

          <h2>Búsqueda de Vecino por RUT</h2>
          <p className="busqueda-subtitle">Consulta los datos históricos y nivel de vulnerabilidad IVPM</p>

          <form onSubmit={handleBuscar} className="busqueda-form">
            <input
              type="text"
              placeholder="Ej: 12345678-9 o 12.345.678"
              value={rutBusqueda}
              onChange={(e) => setRutBusqueda(e.target.value)}
              className="busqueda-input"
            />
            <button type="submit" className="busqueda-btn" disabled={cargando}>
              {cargando ? 'Buscando...' : 'Buscar RUT'}
            </button>
          </form>

          {error && <div className="busqueda-error">{error}</div>}

          {vecino && (
            <div className="resultado-card">
              <div className="resultado-header">
                <h3>{vecino.nombre}</h3>
                <span 
                  className="badge-nivel" 
                  style={{ backgroundColor: getNivelColor(vecino.nivel_riesgo) }}
                >
                  {vecino.nivel_riesgo}
                </span>
              </div>

              <div className="resultado-grid">
                <div><strong>RUT:</strong> {vecino.rut}</div>
                <div><strong>Edad:</strong> {vecino.edad ? `${vecino.edad} años` : 'No registrada'}</div>
                <div><strong>Dirección:</strong> {vecino.direccion || 'No registrada'}</div>
                <div><strong>Unidad Vecinal:</strong> {vecino.unidad_vecinal || 'No registrada'}</div>
                <div><strong>Territorio:</strong> {vecino.franja || 'No registrado'}</div>
                <div><strong>Registro Social (RSH):</strong> {rshTexto}</div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <strong>Estado Visita:</strong> {vecino.hallazgo || 'No registrado'}
                </div>
              </div>

              <div className="ivpm-score-box">
                <span className="score-label">Puntaje Global IVPM:</span>
                <span className="score-value">
                  {vecino.ivpm_score !== null ? `${vecino.ivpm_score} / 100 pts` : 'N/A (Sin contacto/No aplica)'}
                </span>
              </div>

              {/* BOTONES DE ACCIÓN: DESPLEGAR FICHA Y DESCARGAR PDF */}
              <div
                style={{
                  marginTop: '20px',
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}
              >
                <button
                  type="button"
                  onClick={() => setMostrarDetalle(!mostrarDetalle)}
                  style={{
                    padding: '10px 18px',
                    backgroundColor: '#4a5568',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  {mostrarDetalle ? '▲ Ocultar Ficha Técnica Completa' : '📋 Ver Ficha Técnica Completa (8 Dimensiones)'}
                </button>

                <button
                  type="button"
                  onClick={() => descargarFichaPdf({ ...vecino, rsh: rshTexto })}
                  style={{
                    padding: '10px 18px',
                    backgroundColor: '#c53030',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  📄 Descargar en PDF
                </button>
              </div>

              {/* FICHA TÉCNICA COMPLETA CON LAS 8 DIMENSIONES Y DERIVACIÓN */}
              {mostrarDetalle && <DetalleFichaCompleta vecino={vecino} />}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}