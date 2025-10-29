// =====================
// Funciones matemáticas
// =====================
function parseMatriz(texto) {
  const filas = texto.trim().split(/\n+/).map(l => l.split(",").map(v => parseFloat(v.trim())));
  const columnas = filas[0].length;
  if (!filas.every(f => f.length === columnas && f.every(x => !isNaN(x)))) {
    throw new Error("Formato inválido. Todas las filas deben tener igual número de columnas numéricas.");
  }
  return filas;
}

function media(arr) { return arr.reduce((a, b) => a + b, 0) / arr.length; }
function trasponer(M) { return M[0].map((_, j) => M.map(f => f[j])); }
function restarMedia(M) {
  const cols = M[0].length;
  const medias = Array.from({length: cols}, (_, j) => media(M.map(f => f[j])));
  return [M.map(f => f.map((v, j) => v - medias[j])), medias];
}
function multiplicarMatrices(A, B) {
  const res = Array.from({ length: A.length }, () => Array(B[0].length).fill(0));
  for (let i = 0; i < A.length; i++)
    for (let j = 0; j < B[0].length; j++)
      for (let k = 0; k < B.length; k++)
        res[i][j] += A[i][k] * B[k][j];
  return res;
}
function escalarMatriz(M, esc) { return M.map(f => f.map(v => v * esc)); }
function norma(v) { return Math.sqrt(v.reduce((a, b) => a + b*b, 0)); }
function normalizar(v) { const n = norma(v); return v.map(x => x / n); }
function multiplicarMatrizVector(M, v) { return M.map(f => f.reduce((a,b,j)=>a+b*v[j],0)); }
function productoPunto(a, b) { return a.reduce((s,_,i)=>s+a[i]*b[i],0); }

// =====================
// Power iteration para autovalores/autovectores
// =====================
function powerIteration(M, k = 2, maxIter = 1000, tol = 1e-6) {
  const n = M.length;
  let R = M.map(f => f.slice());
  let valores = [], vectores = [];

  for (let comp = 0; comp < k; comp++) {
    let v = Array.from({length: n}, ()=>Math.random());
    v = normalizar(v);
    let lambda = 0;
    for (let iter = 0; iter < maxIter; iter++) {
      const w = multiplicarMatrizVector(R, v);
      const lambdaNew = productoPunto(v, w);
      v = normalizar(w);
      if (Math.abs(lambdaNew - lambda) < tol) break;
      lambda = lambdaNew;
    }
    valores.push(lambda);
    vectores.push(v);

    // deflación
    const outer = v.map(x => v.map(y => x*y));
    R = R.map((fila,i)=>fila.map((val,j)=>val - lambda*outer[i][j]));
  }
  return { valores, vectores };
}

// =====================
// PCA principal
// =====================
document.getElementById("calcular").addEventListener("click", () => {
  const salida = document.getElementById("salida");
  const tablaVar = document.getElementById("tablaVar");
  const canvas = document.getElementById("graficoPCA");
  salida.textContent = "";
  tablaVar.innerHTML = "";

  let X;
  try {
    X = parseMatriz(document.getElementById("matriz").value);
  } catch(e) {
    alert(e.message);
    return;
  }

  const n = X.length, p = X[0].length;
  if (n < 2) {
    alert("Se requieren al menos 2 observaciones.");
    return;
  }

  // Centrado
  const [Xc, medias] = restarMedia(X);
  const Xt = trasponer(Xc);
  const C = escalarMatriz(multiplicarMatrices(Xt, Xc), 1/(n-1));

  // Componentes
  const { valores, vectores } = powerIteration(C, Math.min(2, p));
  const totalVar = valores.reduce((a,b)=>a+b,0);
  const proporciones = valores.map(v => v/totalVar);

  salida.textContent = 
`Matriz de covarianza (${p}x${p})
Autovalores: ${valores.map(v=>v.toFixed(6)).join(", ")}
Varianza total: ${totalVar.toFixed(6)}
Proporción explicada: ${proporciones.map(v=>(v*100).toFixed(2)+"%").join(", ")}
`;

  // === Tabla de varianza explicada ===
  let html = `<h3>Varianza explicada</h3><table border="1" cellpadding="5" style="border-collapse:collapse">
  <thead><tr><th>Componente</th><th>Autovalor</th><th>% Varianza explicada</th></tr></thead><tbody>`;
  for (let i=0;i<valores.length;i++){
    html += `<tr><td>PC${i+1}</td><td>${valores[i].toFixed(6)}</td><td>${(proporciones[i]*100).toFixed(2)}%</td></tr>`;
  }
  html += `</tbody></table>`;
  tablaVar.innerHTML = html;

  // === Calcular loadings (vectores normalizados) ===
  const loadings = trasponer(vectores.slice(0,2));
  let htmlLoad = `<h3>Cargas de las variables (loadings)</h3>
  <table border="1" cellpadding="5" style="border-collapse:collapse">
  <thead><tr><th>Variable</th><th>PC1</th><th>PC2</th></tr></thead><tbody>`;
  for (let i=0;i<p;i++){
    htmlLoad += `<tr><td>X${i+1}</td><td>${loadings[i][0].toFixed(6)}</td><td>${loadings[i][1].toFixed(6)}</td></tr>`;
  }
  htmlLoad += `</tbody></table>`;
  tablaVar.innerHTML += htmlLoad;

  // === Proyección de datos ===
  const Xproj = multiplicarMatrices(Xc, loadings);

  // === Gráfico biplot ===
  if (window.__pcaChart__) window.__pcaChart__.destroy();
  const ctx = canvas.getContext("2d");
  const puntos = Xproj.map(p => ({x:p[0], y:p[1]}));

  // Escalamos las flechas de variables
  const flechas = loadings.map((l,i)=>({
    x: l[0]*Math.sqrt(valores[0]),
    y: l[1]*Math.sqrt(valores[1]),
    label: "X"+(i+1)
  }));

  window.__pcaChart__ = new Chart(ctx, {
    type: "scatter",
    data: {
      datasets: [
        {
          label: "Observaciones",
          data: puntos,
          backgroundColor: "rgba(54,162,235,0.8)",
          pointRadius: 4
        },
        {
          label: "Variables (loadings)",
          data: flechas.map(f=>({x:f.x, y:f.y})),
          pointRadius: 0,
          borderColor: "rgba(255,99,132,1)",
          borderWidth: 2,
          showLine: true,
          parsing: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: { display: true, text: "Biplot: PCA (PC1 vs PC2)" },
        legend: { position: "top" },
        tooltip: { callbacks: { label: (ctx)=>`(${ctx.parsed.x.toFixed(2)}, ${ctx.parsed.y.toFixed(2)})` } }
      },
      scales: {
        x: { title: { display: true, text: "PC1" } },
        y: { title: { display: true, text: "PC2" } }
      }
    },
    plugins: [{
      id: 'labels',
      afterDatasetsDraw(chart, args, opts) {
        const {ctx, chartArea:{left,right,top,bottom}, scales:{x,y}} = chart;
        ctx.save();
        ctx.font = "12px sans-serif";
        ctx.fillStyle = "#d32f2f";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        flechas.forEach(f=>{
          const xPix = x.getPixelForValue(f.x);
          const yPix = y.getPixelForValue(f.y);
          ctx.beginPath();
          ctx.moveTo(x.getPixelForValue(0), y.getPixelForValue(0));
          ctx.lineTo(xPix, yPix);
          ctx.strokeStyle = "rgba(255,99,132,0.8)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillText(f.label, xPix+10, yPix);
        });
        ctx.restore();
      }
    }]
  });
});
