import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/navbar';
import Footer from '../components/footer';
import { apiFetch } from '../api';
import './dashboard.css';
import heroBg from '../assets/hero-bg.png';

import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

export default function Dashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    total_encuestas: 0,
    casos_criticos_altos: 0,
    niveles_riesgo: {},
    hallazgos: {}
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    apiFetch('http://localhost:5000/api/dashboard/stats')
      .then((res) => {
        if (!res.ok) throw new Error('Error en la respuesta del servidor');
        return res.json();
      })
      .then((data) => {
        setStats(data);
        setCargando(false);
      })
      .catch((err) => {
        console.error('Error al cargar métricas:', err);
        setCargando(false);
      });
  }, []);

  const totalCritica = stats?.niveles_riesgo?.['Vulnerabilidad Crítica'] || 0;
  const totalAlta = stats?.niveles_riesgo?.['Vulnerabilidad Alta'] || 0;
  const totalPrioritarios = totalCritica + totalAlta;
  const totalModerada = stats?.niveles_riesgo?.['Vulnerabilidad Moderada'] || 0;
  const totalBaja = stats?.niveles_riesgo?.['Vulnerabilidad Baja'] || 0;
  const totalSinEvaluar = stats?.niveles_riesgo?.['Sin evaluar'] || 0;

  const viviendasVisitadas = stats?.total_encuestas || 0;
  const encuestasRealizadas = totalPrioritarios + totalModerada + totalBaja;

  const calcPct = (parte, total) => {
    if (!total || total <= 0) return '0%';
    return `${((parte / total) * 100).toFixed(1)}%`;
  };

  // Gráfico de Dona (Nivel de Riesgo IVPM)
  const datosRiesgo = {
    labels: ['Crítica', 'Alta', 'Moderada', 'Baja', 'Sin evaluar'],
    datasets: [
      {
        label: 'Personas Mayores',
        data: [totalCritica, totalAlta, totalModerada, totalBaja, totalSinEvaluar],
        backgroundColor: ['#e53e3e', '#ed8936', '#ecc94b', '#38a169', '#cbd5e0'],
        hoverOffset: 6,
        borderWidth: 2,
        borderColor: '#ffffff'
      }
    ]
  };

  const opcionesDona = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '66%',
    plugins: {
      legend: {
        position: 'right',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 16,
          font: { size: 12.5, weight: '600' },
          color: '#2d3748'
        }
      },
      tooltip: {
        backgroundColor: '#1a202c',
        padding: 10,
        cornerRadius: 8
      }
    }
  };

  // Ordenar hallazgos de mayor a menor para barras horizontales más legibles
  const entradasHallazgos = Object.entries(stats?.hallazgos || {}).sort((a, b) => b[1] - a[1]);
  const labelsHallazgos = entradasHallazgos.map(([k]) => k);
  const valoresHallazgos = entradasHallazgos.map(([, v]) => v);

  const datosHallazgos = {
    labels: labelsHallazgos.length > 0 ? labelsHallazgos : ['Sin datos'],
    datasets: [
      {
        label: 'Registros',
        data: valoresHallazgos.length > 0 ? valoresHallazgos : [0],
        backgroundColor: '#3d9735',
        hoverBackgroundColor: '#2f7a29',
        borderRadius: 6,
        barThickness: 20
      }
    ]
  };

  const opcionesBarras = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a202c',
        padding: 10,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: '#edf2f7' },
        ticks: { color: '#718096', font: { size: 11.5 } }
      },
      y: {
        grid: { display: false },
        ticks: {
          color: '#2d3748',
          font: { size: 12, weight: '500' },
          callback: function (value) {
            const label = this.getLabelForValue(value);
            return label.length > 34 ? label.slice(0, 34) + '…' : label;
          }
        }
      }
    }
  };

  return (
    <div className="dashboard-container">
      <Navbar />

      {/* HERO (Intacto según captura) */}
      <div
        className="dashboard-hero"
        style={{ backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), url(${heroBg})` }}
      >
        <h1 className="dashboard-hero-title">ENCUESTAS PERSONAS MAYORES</h1>
      </div>

      {/* BARRA DE ACCIÓN (Intacta según captura) */}
      <div className="dashboard-action-bar">
        <button className="dashboard-action-btn" onClick={() => navigate('/nueva-encuesta')}>
          Nueva Encuesta
        </button>
        <button className="dashboard-action-btn" onClick={() => navigate('/busqueda-rut')}>
          Búsqueda por Rut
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

      {/* CUERPO REDISEÑADO */}
      <main className="dashboard-main">
        <div className="dashboard-header-box">
          <div>
            <h2 className="dashboard-section-title">Panel de Control y Cobertura IVPM</h2>
            <p className="dashboard-section-subtitle">
              Resumen territorial y estratificación de riesgo social de personas mayores — DIDECO La Granja
            </p>
          </div>
          <div className="dashboard-coverage-pill">
            <span className="pill-dot"></span>
            Cobertura efectiva: <strong>{cargando ? '...' : calcPct(encuestasRealizadas, viviendasVisitadas)}</strong>
          </div>
        </div>

        {/* TARJETAS KPI */}
        <section className="dashboard-kpi-grid">
          <div className="kpi-card kpi-card-total">
            <div className="kpi-card-top">
              <span className="kpi-card-label">VIVIENDAS VISITADAS</span>
              <span className="kpi-icon kpi-icon-teal">🏠</span>
            </div>
            <h2 className="kpi-card-value">{cargando ? '...' : viviendasVisitadas.toLocaleString('es-CL')}</h2>
            <div className="kpi-card-footer">
              <span className="kpi-subtext">Total registros en terreno</span>
            </div>
          </div>

          <div className="kpi-card kpi-card-realizadas">
            <div className="kpi-card-top">
              <span className="kpi-card-label">ENCUESTAS CONCRETADAS</span>
              <span className="kpi-icon kpi-icon-blue">📋</span>
            </div>
            <h2 className="kpi-card-value">{cargando ? '...' : encuestasRealizadas.toLocaleString('es-CL')}</h2>
            <div className="kpi-card-footer">
              <span className="kpi-badge-pct badge-blue">
                {cargando ? '...' : calcPct(encuestasRealizadas, viviendasVisitadas)} del total
              </span>
            </div>
          </div>

          <div
            onClick={() => navigate('/prioridad-alta')}
            title="Haz clic para ver el listado de casos con Prioridad Alta y Crítica"
            className="kpi-card kpi-card-clickable kpi-card-critica"
          >
            <div className="kpi-card-top">
              <span className="kpi-card-label">PRIORIDAD ALTA / CRÍTICA</span>
              <span className="kpi-icon kpi-icon-red">🚨</span>
            </div>
            <h2 className="kpi-card-value">{cargando ? '...' : totalPrioritarios.toLocaleString('es-CL')}</h2>
            <div className="kpi-card-footer">
              <span className="kpi-badge-pct badge-red">
                {cargando ? '...' : calcPct(totalPrioritarios, encuestasRealizadas)}
              </span>
              <span className="kpi-card-link">Ver listado →</span>
            </div>
          </div>

          <div
            onClick={() => navigate('/vulnerabilidad-moderada')}
            title="Haz clic para ver el listado de casos con Vulnerabilidad Moderada"
            className="kpi-card kpi-card-clickable kpi-card-moderada"
          >
            <div className="kpi-card-top">
              <span className="kpi-card-label">VULNERABILIDAD MODERADA</span>
              <span className="kpi-icon kpi-icon-yellow">⚠️</span>
            </div>
            <h2 className="kpi-card-value">{cargando ? '...' : totalModerada.toLocaleString('es-CL')}</h2>
            <div className="kpi-card-footer">
              <span className="kpi-badge-pct badge-yellow">
                {cargando ? '...' : calcPct(totalModerada, encuestasRealizadas)}
              </span>
              <span className="kpi-card-link">Ver listado →</span>
            </div>
          </div>

          <div
            onClick={() => navigate('/vulnerabilidad-baja')}
            title="Haz clic para ver el listado de casos con Vulnerabilidad Baja"
            className="kpi-card kpi-card-clickable kpi-card-baja"
          >
            <div className="kpi-card-top">
              <span className="kpi-card-label">VULNERABILIDAD BAJA</span>
              <span className="kpi-icon kpi-icon-green">✅</span>
            </div>
            <h2 className="kpi-card-value">{cargando ? '...' : totalBaja.toLocaleString('es-CL')}</h2>
            <div className="kpi-card-footer">
              <span className="kpi-badge-pct badge-green">
                {cargando ? '...' : calcPct(totalBaja, encuestasRealizadas)}
              </span>
              <span className="kpi-card-link">Ver listado →</span>
            </div>
          </div>
        </section>

        {/* SECCIÓN DE GRÁFICOS VISUALES */}
        <section className="dashboard-charts-grid">
          <div className="dashboard-chart-card">
            <div className="chart-card-header">
              <h4 className="dashboard-chart-title">Distribución por Nivel de Riesgo IVPM</h4>
              <span className="chart-card-tag">Estratificación</span>
            </div>
            <div className="dashboard-doughnut-wrapper">
              <Doughnut data={datosRiesgo} options={opcionesDona} />
            </div>
          </div>

          <div className="dashboard-chart-card">
            <div className="chart-card-header">
              <h4 className="dashboard-chart-title">Resultado de Visitas Territoriales</h4>
              <span className="chart-card-tag">Terreno</span>
            </div>
            <div className="dashboard-bar-wrapper">
              <Bar data={datosHallazgos} options={opcionesBarras} />
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}