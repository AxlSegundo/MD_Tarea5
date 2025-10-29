// =====================
// Funciones auxiliares
// =====================
function crearMatriz(filas, columnas, valor = 0) {
  return Array.from({ length: filas }, () => Array(columnas).fill(valor));
}

function sumarFila(matriz, i) {
  return matriz[i].reduce((a, b) => a + b, 0);
}

function sumarColumna(matriz, j) {
  return matriz.reduce((a, fila) => a + fila[j], 0);
}

// ---- Visual: helpers para heatmap de tabla esperada ----
function normalizadorGlobal(M) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < M.length; i++) {
    for (let j = 0; j < M[0].length; j++) {
      const v = M[i][j];
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const den = (max - min) || 1;
  return (i, j) => (M[i][j] - min) / den;
}
function colorHeat(t) {
  // azul claro -> azul intenso (HSL)
  const l = 95 - Math.round(t * 60); // 95% -> 35%
  return `hsl(210, 60%, ${l}%)`;
}
function renderTablaEsperadaHeatmap(esperados, totalGeneral, contenedor) {
  const filas = esperados.length, columnas = esperados[0].length;
  const norm = normalizadorGlobal(esperados);

  let html = `<h3>Frecuencias esperadas (heatmap)</h3>`;
  html += `<table border="1" cellpadding="5" style="border-collapse:collapse"><tbody>`;
  for (let i = 0; i < filas; i++) {
    html += `<tr>`;
    for (let j = 0; j < columnas; j++) {
      const val = esperados[i][j];
      const t = norm(i, j);
      const bg = colorHeat(t);
      const pct = totalGeneral > 0 ? ` <small>(${(val * 100 / totalGeneral).toFixed(1)}%)</small>` : "";
      html += `<td style="background:${bg}">${val.toFixed(2)}${pct}</td>`;
    }
    html += `</tr>`;
  }
  html += `</tbody></table>`;
  contenedor.innerHTML = html;
}

// =====================
// Referencias HTML
// =====================
const nFilas = document.getElementById("nFilas");
const nCols = document.getElementById("nCols");
const btnGenerar = document.getElementById("generar");
const contenedor = document.getElementById("contenedor-tabla");
const btnCalcular = document.getElementById("calcular");
const salida = document.getElementById("salida");
const tablaEsperadaDiv = document.getElementById("tabla-esperada");

// =====================
// Crear tabla inicial
// =====================
btnGenerar.addEventListener("click", generarTabla);
let tablaInputs = [];

function generarTabla() {
  const filas = Math.max(2, parseInt(nFilas.value) || 2);
  const columnas = Math.max(2, parseInt(nCols.value) || 2);
  contenedor.innerHTML = "";

  const tabla = document.createElement("table");
  tabla.border = "1";
  tabla.cellPadding = "5";
  tabla.style.borderCollapse = "collapse";

  tablaInputs = [];
  for (let i = 0; i < filas; i++) {
    const fila = document.createElement("tr");
    const inputsFila = [];

    for (let j = 0; j < columnas; j++) {
      const celda = document.createElement("td");
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.value = "0";
      input.style.width = "70px";
      celda.appendChild(input);
      fila.appendChild(celda);
      inputsFila.push(input);
    }

    tabla.appendChild(fila);
    tablaInputs.push(inputsFila);
  }

  contenedor.appendChild(tabla);
}

// =====================
// Calcular Chi-cuadrado
// =====================
btnCalcular.addEventListener("click", () => {
  if (tablaInputs.length === 0) {
    alert("Primero genera la tabla de contingencia.");
    return;
  }

  const filas = tablaInputs.length;
  const columnas = tablaInputs[0].length;

  const observados = crearMatriz(filas, columnas);
  for (let i = 0; i < filas; i++) {
    for (let j = 0; j < columnas; j++) {
      observados[i][j] = Math.max(0, parseFloat(tablaInputs[i][j].value) || 0);
    }
  }

  const totalGeneral = observados.flat().reduce((a, b) => a + b, 0);
  if (totalGeneral === 0) {
    alert("La tabla no puede estar vacía.");
    return;
  }

  const esperados = crearMatriz(filas, columnas);
  for (let i = 0; i < filas; i++) {
    for (let j = 0; j < columnas; j++) {
      esperados[i][j] = (sumarFila(observados, i) * sumarColumna(observados, j)) / totalGeneral;
    }
  }

  let chi2 = 0;
  for (let i = 0; i < filas; i++) {
    for (let j = 0; j < columnas; j++) {
      const O = observados[i][j];
      const E = esperados[i][j];
      chi2 += Math.pow(O - E, 2) / (E || 1); // evita /0
    }
  }

  const df = (filas - 1) * (columnas - 1);

  // =====================
  // Mostrar resultados
  // =====================
  salida.textContent =
`Tabla ${filas}x${columnas}
Total general: ${totalGeneral}
Grados de libertad (df): ${df}
Chi-cuadrado (χ²): ${chi2.toFixed(4)}`;

  // =====================
  // Tabla esperada (mejor visual)
  // =====================
  renderTablaEsperadaHeatmap(esperados, totalGeneral, tablaEsperadaDiv);

  // =====================
  // Gráfico de comparación (mejorado)
  // =====================
  // Asegura canvas visible y destruye uno previo
  const canvas = document.getElementById("graficoChi");
  if (!canvas.width) canvas.width = 900;
  if (!canvas.height) canvas.height = 420;

  const etiquetas = [];
  const valoresObs = [];
  const valoresEsp = [];
  for (let i = 0; i < filas; i++) {
    for (let j = 0; j < columnas; j++) {
      etiquetas.push(`(${i + 1},${j + 1})`);
      valoresObs.push(observados[i][j]);
      valoresEsp.push(esperados[i][j]);
    }
  }

  if (window.__chiChart__) {
    window.__chiChart__.destroy();
    window.__chiChart__ = null;
  }

  if (typeof Chart === "undefined") {
    salida.textContent += "\n No se cargó Chart.js. Revisa el <script> del CDN.";
    return;
  }

  const totalObs = valoresObs.reduce((a, b) => a + b, 0) || 1;
  const totalEsp = valoresEsp.reduce((a, b) => a + b, 0) || 1;

  const ctx = canvas.getContext("2d");
  window.__chiChart__ = new Chart(ctx, {
    type: "bar",
    data: {
      labels: etiquetas,
      datasets: [
        {
          label: "Observados",
          data: valoresObs,
          backgroundColor: "rgba(54,162,235,0.7)",
          borderColor: "rgba(54,162,235,1)",
          borderWidth: 1
        },
        {
          label: "Esperados",
          data: valoresEsp,
          backgroundColor: "rgba(255,99,132,0.55)",
          borderColor: "rgba(255,99,132,1)",
          borderWidth: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: {
          display: true,
          text: "Comparación de frecuencias observadas vs esperadas"
        },
        legend: {
          position: "top"
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const v = ctx.parsed.y;
              const pct = ctx.dataset.label === "Observados"
                ? (v * 100 / totalObs)
                : (v * 100 / totalEsp);
              return `${ctx.dataset.label}: ${v} (${pct.toFixed(1)}%)`;
            }
          }
        }
      },
      scales: {
        x: {
          title: { display: true, text: "Celda (fila,columna)" },
          ticks: { maxRotation: 0 }
        },
        y: {
          beginAtZero: true,
          title: { display: true, text: "Frecuencia" }
        }
      }
    }
  });
});
