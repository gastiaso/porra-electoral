import { cargar, avisoVeda, colorCss, ORDEN, ESCENARIOS, NOMBRES, f1, r0, cada100, fecha, sinMovimiento } from './comun.js';

const cont = document.getElementById('contenido');
const miles = n => (+n).toLocaleString('es-ES');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NBSP = ' ';
const dec = (x, d = 1) => (+x).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const signo = (x, d = 1) => { const r = +(+x).toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '') + dec(Math.abs(r), d); };
const enLista = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`;
const json = url => fetch(url, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
const QUIEN = { PP: 'el PP', PSOE: 'el PSOE', FA: 'el Frente Amplio' };
const quien = k => QUIEN[k] || NOMBRES[k];
const CUATRO = ['PP', 'PSOE', 'VOX', 'FA'];
const DEMOCRATA = 'https://www.democrata.es/elecciones-generales-espana/herramientas/encuestas';
const CIERRE = '2026-11-23';
// fechas de campo cortas, como en «Las encuestadoras»: «2–4 nov», «26 oct–8 nov»
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dia = f => { const [, m, d] = f.split('-'); return `${+d} ${MES[+m - 1]}`; };
const campo = (a, b) => { if (a === b) return dia(a); const [, ma, da] = a.split('-'), [, mb, db] = b.split('-');
  return ma === mb ? `${+da}–${+db} ${MES[+mb - 1]}` : `${dia(a)}–${dia(b)}`; };   // última actualización antes de la veda (LOREG, art. 69.7)

try {
  // Con los resultados (datos/evaluacion.json, de R/10_evaluacion.R), la portada abre con el resultado frente a la media;
  // sin ese fichero, con la media y la palanca, como antes de las elecciones.
  const [D, E, casas] = await Promise.all([cargar(), json('datos/evaluacion.json'), json('datos/casas.json')]);
  if (D.meta.veda) {
    avisoVeda(cont);
    document.getElementById('enlace-csv').hidden = true;
  } else {
    pintar(D, E?.meta && E.voto && E.escanos ? E : null, casas);
  }
} catch (err) {
  cont.innerHTML = `<p class="error" role="alert">${err.message} Recarga la página. Si el problema sigue, los datos están en <a href="datos/modelo.json">datos/modelo.json</a>.</p>`;
}

function pintar(D, E, casas) {
  const S = D.meta.simulaciones, c = document.getElementById('corte');
  let lejos = null;
  if (E) {
    // Con resultados: el sello del escrutinio sustituye al de «datos cerrados»; la fecha de la cabecera queda como está
    const prov = E.meta.estado !== 'definitivo', esc2 = E.meta.escrutado != null ? `, con el ${dec(E.meta.escrutado, 2)}${NBSP}% escrutado` : '';
    c.insertAdjacentHTML('afterend', `<span class="sello-cierre">${prov ? `Resultados provisionales${esc2}. Pueden cambiar hasta el escrutinio general.` : 'Resultados del escrutinio general.'}</span>`);
    c.parentElement.classList.add('con-sello');
    document.getElementById('pie-texto').textContent = `Resultados: Ministerio del Interior, escrutinio ${prov ? 'provisional' : 'general'}. ` + D.pie;
    lejos = prepararLejos(E, casas);
  } else {
    document.querySelector('.titulo-media').textContent = 'La media de encuestas';
    c.textContent = `Media de encuestas a ${fecha(D.meta.corte)}`;
    // Desde la última actualización, un sello deja claro que las cifras ya no cambian hasta que cierren los colegios
    if (D.meta.corte >= CIERRE) {
      c.insertAdjacentHTML('afterend', '<span class="sello-cierre">Datos cerrados el 23 de noviembre a las 23:59. No se actualizan hasta el cierre de los colegios.</span>');
      c.parentElement.classList.add('con-sello');
    }
    document.getElementById('pie-texto').textContent = D.pie;
  }

  cont.innerHTML = (E ? resultados(E) + (lejos?.html || '') : media(D)) + `
    ${E ? '<div class="llamada"><p><b>¿Cómo te ha ido?</b>La porra ya se corrige con los resultados. Ábrela con tu enlace, o en este navegador si la sellaste aquí, y mira la clasificación de tu peña.</p><a class="palanca" href="porra.html">Ver mi porra</a></div>'
      : '<div class="llamada"><p><b>¿Tú qué crees?</b>Rellena tu porra del 29N, compártela con tus amigos y compárala con los resultados la noche electoral. Sin dinero.</p><a class="palanca" href="porra.html">Rellenar mi porra</a></div>'}

    <h2>Cómo se ha movido la media</h2>
    <p class="nota">Línea: media corregida por el sesgo de cada empresa. Banda: donde cae en 9 de cada 10 casos. Puntos: cada encuesta. El tramo final, sin encuestas, es la proyección al 29 de noviembre.</p>
    <div class="grafico" id="grafico"></div>
    <details class="datos-grafico"><summary>Ver los datos del gráfico</summary>
      <p class="nota">Media corregida de cada partido, en % de voto, una fecha por semana. Desde el ${fecha(D.meta.corte)}, proyección.</p>
      <div class="desliza" tabindex="0" role="region" aria-label="Datos del gráfico">${tablaSerie(D)}</div>
    </details>

    <h2>Quién se lleva el último escaño</h2>
    <p class="nota">Las circunscripciones donde el último escaño está más disputado. 1 es el favorito; X, empate técnico (menos de 5 puntos de diferencia); 2, el siguiente.</p>
    <div class="desliza"><table class="x12"><caption class="mudo">Quién se lleva el último escaño en cada circunscripción: 1, favorito; X, empate técnico; 2, el siguiente</caption><thead><tr><th scope="col"><span class="mudo">Fila</span></th><th scope="col" class="izq">Circunscripción (escaños)</th><th scope="col" style="text-align:center">1</th><th scope="col" class="colx" style="text-align:center">X</th><th scope="col" style="text-align:center">2</th></tr></thead><tbody id="x12"></tbody></table></div>

    <h2>¿Y si las encuestas se equivocan?</h2>
    <p class="nota">La media da por hecho que las empresas, en conjunto, aciertan. No siempre pasa: en 2023 se pasaron con el PP y se quedaron cortas con el PSOE. Por eso repetimos la elección ${miles(S)} veces con cada uno de estos supuestos. Cada tarjeta resume 100 de esas elecciones: un cuadro negro es una elección en la que PP y Vox suman 176 escaños o más, y uno blanco, una en la que no llegan. <a href="preguntas.html#escenarios">¿Por qué no hay una única cifra?</a></p>
    <div class="falla" id="falla"></div>
    <p class="seguir"><a class="volver" href="supuestos.html">Prueba otros supuestos</a></p>

    <details><summary>Las ${D.meta.encuestas} encuestas de la media</summary>
      <p class="fuente-encuestas">Cifras, fechas de campo y muestras: <a href="${DEMOCRATA}" rel="noopener">base de sondeos de Demócrata</a>, que enlaza cada estudio con su publicación original; la última columna dice de dónde sale cada fila. Qué hace cada empresa y cuánto se separa de las demás: <a href="casas.html">Las encuestadoras</a>. Para filtrarlas y ordenarlas: <a href="encuestas.html">Las encuestas</a>.</p>
      <div class="desliza" tabindex="0" role="region" aria-label="Encuestas de la media"><table class="encuestas"><caption class="mudo">Encuestas de la media, de la más reciente a la más antigua: empresa, medio, fechas de campo, muestra, % de voto y fuente</caption><thead><tr><th scope="col" class="izq">Empresa</th><th scope="col" class="izq">Medio</th><th scope="col" class="izq">Campo</th><th scope="col">Muestra</th><th scope="col">PP</th><th scope="col">PSOE</th><th scope="col">Vox</th><th scope="col">FA</th><th scope="col">Podemos</th><th scope="col">SALF</th><th scope="col" class="izq">Fuente</th></tr></thead><tbody id="encuestas"></tbody></table></div>
    </details>`;

  if (E) {
    const nodo = document.getElementById('distancias');
    if (lejos) distancias(nodo, lejos.filas);
    let anchoD = nodo?.clientWidth, esperaD;
    addEventListener('resize', () => { clearTimeout(esperaD); esperaD = setTimeout(() => { if (nodo && Math.abs(nodo.clientWidth - anchoD) > 20) { anchoD = nodo.clientWidth; distancias(nodo, lejos.filas); } }, 200); });
  } else palanca(D);
  resto(D);
}

// ---------------------------------------------------------------- antes de los resultados: la media y la palanca
function media(D) {
  const B = D.bloque_pp_vox, S = D.meta.simulaciones;
  return `
    <p class="entradilla">Si las encuestas aciertan de media, <strong>PP y Vox suman ${B.mediana} escaños</strong>: entre ${B.p05} y ${B.p95} en 9 de cada 10 simulaciones. La mayoría absoluta está en 176 y la superan en ${cada100(B.p_mayoria)}. Si fallan como en 2023, el margen se estrecha: está más abajo.</p>

    <div class="maquina">
      <p class="modo" id="modo"><b>La media.</b> Lo que sale más a menudo en las ${miles(S)} elecciones simuladas.</p>
      <div class="botones">
        <button class="palanca" id="palanca" type="button"><svg viewBox="0 0 22 30" aria-hidden="true"><rect x="3" y="24" width="16" height="5" fill="currentColor"/><g class="brazo"><rect x="9.5" y="5" width="3" height="21" fill="currentColor"/><circle cx="11" cy="5" r="4.5" fill="#d9480f"/></g></svg>Tirar de la palanca</button>
        <button class="volver" id="volver" type="button" hidden>Volver a la media</button>
      </div>
      <p class="mudo" id="anuncio" role="status"></p>
    </div>
    <table class="boleto-tabla">
      <caption class="mudo">Voto y escaños por candidatura</caption>
      <thead><tr><th scope="col"><span class="mudo">Fila</span></th><th scope="col" class="izq">Candidatura</th><th scope="col">% voto</th><th scope="col">Escaños</th><th scope="col">9 de cada 10</th></tr></thead>
      <tbody id="filas"></tbody>
    </table>`;
}

function palanca(D) {
  const B = D.bloque_pp_vox, N = D.nombres, S = D.meta.simulaciones;
  const filas = document.getElementById('filas');
  const celdas = {};
  ORDEN.forEach((k, j) => {
    const e = D.escanos[k], v = D.voto(k);
    filas.insertAdjacentHTML('beforeend', `<tr><td class="n">${j + 1}</td><td class="izq"><span class="cuadro" style="background:${colorCss(k)}"></span>${N[k]}</td>
      <td>${v ? f1(v.mediana) : '–'}</td><td class="esc" id="e-${k}">${r0(e.mediana)}</td><td>${r0(e.p05)}–${r0(e.p95)}</td></tr>`);
    celdas[k] = document.getElementById('e-' + k);
  });
  filas.insertAdjacentHTML('beforeend', `<tr class="pleno"><td class="n">15</td><td class="izq">PP + Vox</td><td></td><td><span class="sello" id="pleno">${B.mediana}</span></td><td>${B.p05}–${B.p95}</td></tr>`);
  const pleno = document.getElementById('pleno'), modo = document.getElementById('modo');
  const palanca = document.getElementById('palanca'), volver = document.getElementById('volver');
  const tabla = document.querySelector('.boleto-tabla');
  let i = 0, rodando = false;

  // Para lectores de pantalla: un resumen al terminar cada tirada (la animación no se anuncia)
  const anuncio = document.getElementById('anuncio');
  const resumen = (e, s) => `PP ${e.PP}, PSOE ${e.PSOE}, Vox ${e.VOX}, Frente Amplio ${e.FA}. PP y Vox suman ${s}${s >= 176 ? ': mayoría absoluta' : ': no llegan a 176'}.`;
  const ponerMedia = () => {
    ORDEN.forEach(k => celdas[k].textContent = r0(D.escanos[k].mediana));
    pleno.textContent = B.mediana; pleno.classList.remove('no');
    modo.innerHTML = `<b>La media.</b> Lo que sale más a menudo en las ${miles(S)} elecciones simuladas.`;
    volver.hidden = true;
    anuncio.textContent = 'La media. ' + resumen(Object.fromEntries(ORDEN.map(k => [k, r0(D.escanos[k].mediana)])), B.mediana);
  };
  const ponerTirada = t => {
    ORDEN.forEach(k => celdas[k].textContent = t[k]);
    const s = t.PP + t.VOX; pleno.textContent = s; pleno.classList.toggle('no', s < 176);
    modo.innerHTML = `<b>Tirada ${miles(t.n)} de ${miles(S)}.</b> ${s >= 176 ? 'PP y Vox suman mayoría' : 'PP y Vox no llegan a 176'} en esta elección simulada. Ninguna tirada es una predicción: la media es lo que se repite.`;
    volver.hidden = false;
    anuncio.textContent = `Tirada ${miles(t.n)} de ${miles(S)}. ` + resumen(t, s);
  };
  palanca.addEventListener('click', () => {
    if (rodando) return;
    const t = D.tiradas[i++ % D.tiradas.length];
    palanca.classList.add('tirando'); setTimeout(() => palanca.classList.remove('tirando'), 350);
    if (sinMovimiento()) return ponerTirada(t);
    rodando = true; tabla.classList.add('rodando');
    const t0 = performance.now(), dur = k => 450 + ORDEN.indexOf(k) * 45;
    const paso = now => {
      let vivo = false;
      ORDEN.forEach(k => {
        if (now - t0 < dur(k)) { vivo = true; const e = D.escanos[k]; celdas[k].textContent = Math.round(e.p05 + Math.random() * (e.p95 - e.p05)); }
        else celdas[k].textContent = t[k];
      });
      if (vivo) { pleno.textContent = Math.round(B.p05 + Math.random() * (B.p95 - B.p05)); requestAnimationFrame(paso); }
      else { rodando = false; tabla.classList.remove('rodando'); ponerTirada(t); }
    };
    requestAnimationFrame(paso);
  });
  volver.addEventListener('click', () => { ponerMedia(); palanca.focus(); });   // el botón se oculta: el foco vuelve a la palanca
}

// ---------------------------------------------------------------- con los resultados: resultado frente a la media
function resultados(E) {
  const M = E.meta, V = E.voto, S = E.escanos, b = S.pp_vox, prov = M.estado !== 'definitivo';
  const vp = k => V.partidos.find(x => x.partido === k), vo = k => V.otros?.find(x => x.partido === k), sp = k => S.partidos.find(x => x.partido === k);
  const fr = [];
  if (!M.completo) fr.push(`Con los escaños asignados hasta ahora, PP y Vox suman <strong>${b.resultado}</strong>; faltan circunscripciones por completar.`);
  else fr.push(`PP y Vox suman <strong>${b.resultado} escaños</strong>, ${b.mayoria ? 'mayoría absoluta' : 'sin mayoría absoluta'}. La media de encuestas les daba ${b.mediana}, entre ${b.p05} y ${b.p95} en 9 de cada 10 simulaciones, y la mayoría en ${cada100(b.p_mayoria)}.`);
  const des = V.partidos.filter(x => Math.abs(x.error) >= 0.5).sort((x, y) => Math.abs(y.error) - Math.abs(x.error)).slice(0, 2);
  if (des.length) fr.push(`En voto, quien más se separó de la media fue ${des.map(x => `${quien(x.partido)} (${dec(Math.abs(x.error))} puntos ${x.error > 0 ? 'más' : 'menos'})`).join(' y, después, ')}.`);

  const subfila = t => `<span class="media-fila">${t}</span>`, int = s => `<span class="int"> (${s.p05}–${s.p95})</span>`;
  const filas = ORDEN.map((k, j) => {
    const corto = { FA: 'FA', BILDU: 'Bildu', AA: 'Adelante' }[k];   // en el móvil, para que el nombre quepa en una línea
    const v = vp(k) || vo(k), s = sp(k), nom = `<span class="cuadro" style="background:${colorCss(k)}"></span>` +
      (corto ? `<span class="n-largo">${NOMBRES[k]}</span><span class="n-corto">${corto}</span>` : NOMBRES[k]);
    if (k === 'UPN' && v && v.resultado === 0)   // UPN fue en coalición con el PP (UPN-PP): sus votos y escaños cuentan como del PP
      return `<tr><td class="n">${j + 1}</td><td class="izq">${nom}${subfila('con el PP: cuenta como PP')}</td><td>–</td><td></td><td class="esc">–</td><td></td></tr>`;
    return `<tr><td class="n">${j + 1}</td><td class="izq">${nom}</td>
      <td>${v ? `<b>${f1(v.resultado)}</b>${subfila(`${vp(k) ? 'media' : 'modelo'} ${f1(v.media ?? v.supuesto)}`)}` : '–'}</td><td class="dif">${v ? signo(v.error) : ''}</td>
      <td class="esc">${s ? `${s.resultado}${subfila(`media ${s.mediana}${int(s)}`)}` : '–'}</td><td class="dif">${s ? signo(s.error, 0) : ''}</td></tr>`;
  }).join('');
  const ppv = ['PP', 'VOX'].map(vp), suma = c => ppv.reduce((a, x) => a + x[c], 0);
  const pleno = `<tr class="pleno"><td class="n">15</td><td class="izq">PP + Vox</td>
    <td>${f1(suma('resultado'))}${subfila(`media ${f1(suma('media'))}`)}</td><td class="dif">${signo(suma('resultado') - suma('media'))}</td>
    <td class="esc"><span class="sello${b.mayoria ? '' : ' no'}">${b.resultado}</span>${subfila(`media ${b.mediana}${int(b)}`)}</td><td class="dif">${signo(b.resultado - b.mediana, 0)}</td></tr>`;

  return `
    <p class="entradilla">${fr.join(' ')}</p>
    <div class="desliza"><table class="boleto-tabla resultados-tabla">
      <caption class="mudo">Resultado y media de encuestas de cada candidatura, en voto y en escaños</caption>
      <thead><tr><th scope="col"><span class="mudo">Fila</span></th><th scope="col" class="izq">Candidatura</th><th scope="col">% voto</th><th scope="col">Dif.<span class="mudo"> en voto</span></th><th scope="col">Escaños</th><th scope="col">Dif.<span class="mudo"> en escaños</span></th></tr></thead>
      <tbody>${filas}${pleno}</tbody>
    </table></div>
    <p class="nota nota-resultados">Resultado: escrutinio ${prov ? 'provisional' : 'general'} del Ministerio del Interior${M.escrutado != null ? `, con el ${dec(M.escrutado, 2)}${NBSP}% escrutado` : ''}.
    Media: la última antes de la veda, con encuestas hasta el ${fecha(M.corte)}, proyectada al 29 de noviembre; en escaños, la mediana de ${miles(M.simulaciones)} simulaciones y, entre paréntesis, dónde cayeron 9 de cada 10.
    Los partidos que no entran en la media llevaban en el modelo un voto fijo («modelo»). Dif.: el resultado menos la media.
    ${(M.avisos || []).map(esc).join(' ')} <a href="evaluacion.html">Todo el detalle, en «¿En qué acertamos?»</a>.</p>`;
}

// ---------------------------------------------------------------- con los resultados: cuánto se alejó cada encuesta
function prepararLejos(E, casas) {
  const V = E.voto, vp = k => V.partidos.find(x => x.partido === k);
  const pub = {};
  (casas?.casas || []).forEach(c => pub[c.id] = { nombre: c.nombre, clientes: c.clientes || [] });
  // medio: el de la ficha de la empresa, con tildes; si tiene varios (el CIS), el de la encuesta evaluada
  const medio = x => pub[x.casa]?.clientes.length === 1 ? pub[x.casa].clientes[0] : x.medio;
  // solo las encuestas publicadas; las reestimaciones propias con microdatos están en «¿En qué acertamos?»
  const enc = (E.casas || []).filter(x => x.tipo === 'encuesta' && x.error_medio != null)
    .map(x => ({ ...x, nombre: pub[x.casa]?.nombre || x.casa, medio: medio(x), e: x.error_medio }));
  if (!enc.length || !CUATRO.every(vp)) return null;
  const ref = (nombre, corto, largo, campo) => {
    const r = { nombre, corto, largo, ref: true };
    CUATRO.forEach(k => r['error_' + k] = vp(k)[campo]);
    r.e = CUATRO.reduce((a, k) => a + Math.abs(r['error_' + k]), 0) / CUATRO.length;
    return r;
  };
  const media = ref('Media de encuestas', 'Media encuestas', 'Media de encuestas (este modelo)', 'error');
  const filas = [...enc, media, ref('Promedio simple', 'Promedio simple', 'Promedio simple de las últimas encuestas', 'error_simple')].sort((a, b) => a.e - b.e);

  const n = enc.length, mejor = enc.filter(x => x.e < media.e).sort((a, b) => a.e - b.e), m = mejor.length;
  const cifra = x => ['una', 'dos', 'tres'][x - 1] || x;
  const fr = [m === 0 ? `Ninguna de las ${n} encuestas se acercó al resultado tanto como la media de encuestas.`
    : m <= 3 ? `Solo ${cifra(m)} de las ${n} encuestas se ${m === 1 ? 'acercó' : 'acercaron'} al resultado más que la media de encuestas: ${enLista(mejor.map(x => esc(x.nombre)))}.`
    : `${m} de las ${n} encuestas se acercaron al resultado más que la media de encuestas.`];
  // si casi todas fallaron hacia el mismo lado en un partido, se dice: es el error que una media no corrige
  const comunes = CUATRO.map(k => {
    const xs = enc.filter(x => x['error_' + k] != null), mas = xs.filter(x => x['error_' + k] > 0).length, menos = xs.filter(x => x['error_' + k] < 0).length;
    return { k, n: xs.length, c: Math.max(mas, menos), mas: mas >= menos };
  }).filter(x => x.n && x.c / x.n >= 0.8);
  if (comunes.length) fr.push(`Casi todas fallaron hacia el mismo lado: ${enLista(comunes.map(x => `${quien(x.k)} sacó ${x.mas ? 'más' : 'menos'} de lo que le daban ${x.c} de ${x.n}`))}. Ese error, común a casi todas, es el que una media no puede corregir.`);

  const tabla = `<table><caption class="mudo">Distancia de la última encuesta de cada empresa al resultado, de menor a mayor</caption>
    <thead><tr><th scope="col" class="izq">Empresa</th><th scope="col" class="izq">Medio</th><th scope="col" class="izq">Campo hasta</th>${CUATRO.map(k => `<th scope="col">${k === 'FA' ? 'FA' : NOMBRES[k]}</th>`).join('')}<th scope="col">Distancia</th></tr></thead><tbody>` +
    filas.map(x => `<tr${x.ref ? ' class="proyeccion"' : ''}><th scope="row" class="izq">${esc(x.largo || x.nombre)}</th><td class="izq">${esc(x.medio || '')}</td><td class="izq">${x.fin ? dia(x.fin) : ''}</td>` +
      CUATRO.map(k => `<td>${x['error_' + k] == null ? '–' : signo(x['error_' + k])}</td>`).join('') + `<td><b>${dec(x.e, 2)}</b></td></tr>`).join('') + '</tbody></table>';

  return { filas, html: `
    <h2>Cuánto se alejó cada encuesta</h2>
    <p class="frase">${fr.join(' ')}</p>
    <p class="nota">La última encuesta de cada empresa antes de la veda: cuántos puntos se separó del resultado, de media y sin signo, en PP, PSOE, Vox y Frente Amplio. En naranja, la media de encuestas de este modelo y el promedio simple de esas mismas encuestas. Una encuesta con el campo lejos del 29 de noviembre no medía lo mismo que una de la última semana.</p>
    <div class="grafico distancias" id="distancias"></div>
    <details class="datos-grafico"><summary>Ver los datos del gráfico</summary>
      <p class="nota">En puntos. Por partido, el resultado menos la encuesta: positivo si el partido sacó más de lo que le daba. Distancia: la media de las cuatro diferencias, sin signo.</p>
      <div class="desliza" tabindex="0" role="region" aria-label="Distancia de cada encuesta al resultado">${tabla}</div>
    </details>` };
}

function distancias(nodo, filas) {
  if (!nodo) return;
  const W = Math.max(300, nodo.clientWidth || 800), estrecho = W < 560;
  const iz = estrecho ? 126 : 166, de = estrecho ? 52 : 120, alto = 24, arr = 26, aba = 4, H = arr + filas.length * alto + aba;
  const tope = Math.max(1, Math.ceil(Math.max(...filas.map(f => f.e)))), X = v => iz + v / tope * (W - iz - de);
  const media = filas.find(f => f.ref && f.nombre === 'Media de encuestas');
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Distancia de la última encuesta de cada empresa al resultado, en puntos, de menor a mayor, con la media de encuestas y el promedio simple. Los datos están en la tabla que sigue al gráfico.">`;
  for (let v = 0; v <= tope; v++) s += `<line class="rej" x1="${X(v)}" x2="${X(v)}" y1="${arr - 6}" y2="${H - aba}" stroke-opacity="${v ? .12 : .6}"/>` +
    `<text class="eje" x="${X(v)}" y="${arr - 11}" text-anchor="middle" font-size="12">${v}</text>`;
  s += `<text class="eje" x="${W - de + 8}" y="${arr - 11}" font-size="12">puntos</text>`;
  if (!estrecho) s += `<text class="eje" x="${W - de + 64}" y="${arr - 11}" font-size="12">campo</text>`;
  if (media) s += `<line class="linea-media" x1="${X(media.e)}" x2="${X(media.e)}" y1="${arr - 6}" y2="${H - aba}"/>`;
  filas.forEach((f, i) => {
    const y = arr + i * alto + alto / 2;
    s += `<g${f.ref ? ' class="ref"' : ''}><text class="etq" x="${iz - 8}" y="${y + 4}" text-anchor="end" font-size="${estrecho ? 11.5 : 13}">${esc(estrecho && f.corto ? f.corto : f.nombre)}</text>` +
      `<rect class="barra" x="${X(0)}" y="${y - 6}" width="${Math.max(1, X(f.e) - X(0)).toFixed(1)}" height="12"/>` +
      `<text class="val" x="${W - de + 8}" y="${y + 4}" font-size="${estrecho ? 12 : 13}">${dec(f.e, 2)}</text>` +
      (!estrecho && f.fin ? `<text class="fecha" x="${W - de + 64}" y="${y + 4}" font-size="12">${dia(f.fin)}</text>` : '') + '</g>';
  });
  nodo.innerHTML = s + '</svg><div class="lectura" hidden></div>';
  const svg = nodo.querySelector('svg'), lec = nodo.querySelector('.lectura');
  const dif = (f, k) => `${k === 'FA' ? 'FA' : NOMBRES[k]} ${f['error_' + k] == null ? '–' : signo(f['error_' + k])}`;
  const leer = ev => {
    const r = svg.getBoundingClientRect(), k = r.width / W, i = Math.floor(((ev.clientY - r.top) / k - arr) / alto);
    if (i < 0 || i >= filas.length) { lec.hidden = true; return; }
    const f = filas[i];
    lec.innerHTML = `<b>${esc(f.largo || f.nombre)}</b>${f.medio ? `<br>${esc(f.medio)}` : ''}${f.fin ? `<br>Campo hasta el ${fecha(f.fin)}` : ''}` +
      `<br>${dif(f, 'PP')} · ${dif(f, 'PSOE')}<br>${dif(f, 'VOX')} · ${dif(f, 'FA')}<br>Distancia: ${dec(f.e, 2)} puntos`;
    lec.hidden = false;
    const px = ev.clientX - r.left, izq = px > r.width / 2 ? px - lec.offsetWidth - 14 : px + 14;
    lec.style.left = `${Math.max(0, Math.min(r.width - lec.offsetWidth, izq))}px`;
    lec.style.top = `${(arr + (i + 1) * alto) * k + 2}px`;
  };
  svg.addEventListener('pointermove', leer); svg.addEventListener('pointerdown', leer);
  svg.addEventListener('pointerleave', () => { lec.hidden = true; });
}

// ---------------------------------------------------------------- lo que no cambia con los resultados
function resto(D) {
  const N = D.nombres;
  // ---------------------------------------------------------------- gráfico
  const g = document.getElementById('grafico'); grafico(D, g);
  let ancho = g.clientWidth, espera;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (Math.abs(g.clientWidth - ancho) > 20) { ancho = g.clientWidth; grafico(D, g); } }, 200); });

  // ---------------------------------------------------------------- 1-X-2
  const x12 = document.getElementById('x12');
  const nc = k => ({ FA: 'F. Amplio', BILDU: 'Bildu', AA: 'Adelante' })[k] || N[k];
  D.en_juego.slice(0, 8).forEach((x, j) => {
    const empate = (x.q1 - x.q2) < 0.05;
    x12.insertAdjacentHTML('beforeend', `<tr><td class="n">${j + 1}</td><td class="izq">${x.provincia} (${x.escanos})</td>
      <td class="c"><span class="marca ${empate ? '' : 'fav'}">${nc(x.p1)} ${Math.round(x.q1 * 100)} %</span>${empate ? '<span class="marca fav x-movil">X</span>' : ''}</td>
      <td class="c colx">${empate ? '<span class="marca fav">X</span>' : ''}</td>
      <td class="c"><span class="marca">${nc(x.p2)} ${Math.round(x.q2 * 100)} %</span></td></tr>`);
  });

  // ---------------------------------------------------------------- escenarios
  const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const veredicto = p => p >= 0.95 ? 'Mayoría casi segura' : p >= 0.75 ? 'Mayoría probable' : p >= 0.6 ? 'Mayoría algo más probable que no' : p > 0.4 ? 'A cara o cruz' : p > 0.25 ? 'Mayoría poco probable' : 'Mayoría muy improbable';
  document.getElementById('falla').innerHTML = ESCENARIOS.map((s, j) => {
    const x = D.escenario(s.id), n = Math.round(x.p_mayoria * 100);
    const n100 = x.p_mayoria >= 1 ? 100 : Math.min(99, Math.max(0, n));   // nunca 100 si no es seguro
    const cuadros = Array.from({ length: 100 }, (_, i) => `<i class="${i < n100 ? 'si' : ''}"></i>`).join('');
    return `<div class="${j === 0 ? 'media' : ''}"><span class="cifra">${s.corto}</span>
      <div class="cien" role="img" aria-label="${cuantos(n100, 'cuadro negro', 'cuadros negros')} y ${cuantos(100 - n100, 'blanco', 'blancos')}: PP y Vox llegan a 176 en ${cada100(x.p_mayoria)} elecciones simuladas">${cuadros}</div>
      <b>${veredicto(x.p_mayoria)}:</b> PP y Vox llegan a 176 en ${cada100(x.p_mayoria)} elecciones simuladas.
      El reparto más habitual: PP ${r0(x.PP)}, PSOE ${r0(x.PSOE)}, Vox ${r0(x.VOX)}.
      El PSOE queda por delante del PP en escaños en ${cada100(x.p_psoe_primero)}.</div>`;
  }).join('');

  // ---------------------------------------------------------------- encuestas
  const nf = v => (v === null || v === undefined || v === '') ? '–' : f1(+v);
  document.getElementById('encuestas').innerHTML = [...D.encuestas].sort((a, b) => b.fin.localeCompare(a.fin)).map(e =>
    `<tr><td class="izq">${esc(e.casa)}</td><td class="izq">${esc(e.cliente)}</td><td class="izq">${campo(e.inicio, e.fin)}</td><td>${miles(+e.n)}</td>
     <td>${nf(e.PP)}</td><td>${nf(e.PSOE)}</td><td>${nf(e.VOX)}</td><td>${nf(e.FA)}</td><td>${nf(e.POD)}</td><td>${nf(e.SALF)}</td><td class="izq fuente">${esc(e.fuente) || '–'}</td></tr>`).join('');
}

// Alternativa textual al gráfico: una fecha por semana, el día de corte y la proyección al 29 de noviembre
function tablaSerie(D) {
  const P = ['PP', 'PSOE', 'VOX', 'FA', 'POD', 'SALF'], corte = Date.parse(D.meta.corte);
  const serie = P.map(k => D.serie.filter(x => x.partido === k)), fechas = serie[0].map(x => x.fecha);
  const filas = fechas.map((f, j) => ({ f, j })).filter(({ f, j }) => j % 7 === 0 || f === D.meta.corte || j === fechas.length - 1);
  const ult = fechas.length - 1, rango = p => `${f1(Math.max(0, p.lo))}–${f1(p.hi)}`;
  return `<table><caption class="mudo">Media corregida de cada partido, en % de voto</caption>
    <thead><tr><th scope="col" class="izq">Fecha</th>${P.map(k => `<th scope="col">${D.nombres[k]}</th>`).join('')}</tr></thead><tbody>` +
    filas.map(({ f, j }) => { const pr = Date.parse(f) > corte;
      return `<tr${pr ? ' class="proyeccion"' : ''}><th scope="row" class="izq">${fecha(f)}${pr ? ' (proyección)' : ''}</th>${serie.map(x => `<td>${f1(x[j].med)}</td>`).join('')}</tr>`; }).join('') +
    `<tr class="proyeccion"><th scope="row" class="izq">${fecha(fechas[ult])}, 9 de cada 10</th>${serie.map(x => `<td>${rango(x[ult])}</td>`).join('')}</tr></tbody></table>`;
}

function grafico(D, nodo) {
  const P = ['PP', 'PSOE', 'VOX', 'FA', 'POD', 'SALF'], W = Math.max(320, nodo.clientWidth || 820), estrecho = W < 600;
  const H = estrecho ? 300 : 380, m = { t: 14, r: estrecho ? 82 : 170, b: 30, l: 30 };
  const corto = { PP: 'PP', PSOE: 'PSOE', VOX: 'Vox', FA: 'FA', POD: 'Podemos', SALF: 'SALF' };
  const serie = P.map(k => D.serie.filter(x => x.partido === k));
  const fechas = serie[0].map(x => x.fecha), t0 = Date.parse(fechas[0]), t1 = Date.parse(fechas.at(-1));
  const corte = Date.parse(D.meta.corte);
  const X = f => m.l + (Date.parse(f) - t0) / (t1 - t0) * (W - m.l - m.r), Y = v => m.t + (1 - v / 36) * (H - m.t - m.b);
  const linea = (pts, acc) => pts.map((p, j) => `${j ? 'L' : 'M'}${X(p.fecha).toFixed(1)},${Y(acc(p)).toFixed(1)}`).join('');
  // Colores: los de partido con var() (cambian de noche); rejilla, ejes y etiquetas, por clase desde estilo.css
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="Evolución de la media de encuestas por partido desde finales de septiembre, con proyección al 29 de noviembre. Con las flechas se recorren las fechas; los datos están en la tabla que sigue al gráfico.">`;
  for (let v = 0; v <= 35; v += 5) svg += `<line class="rej" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke-opacity="${v ? .1 : .5}"/><text class="eje" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12">${v}</text>`;
  (estrecho ? [['2026-10-01', '1 oct'], ['2026-11-08', '8 nov'], ['2026-11-29', '29 nov']] : [['2026-10-01', '1 oct'], ['2026-10-28', '28 oct'], ['2026-11-08', '8 nov'], ['2026-11-29', '29 nov']]).forEach(([f, et]) =>
    svg += `<line class="rej" x1="${X(f)}" x2="${X(f)}" y1="${m.t}" y2="${H - m.b}" stroke-opacity=".15" stroke-dasharray="2 3"/><text class="eje" x="${X(f)}" y="${H - 10}" text-anchor="middle" font-size="12">${et}</text>`);
  svg += `<rect class="proy" x="${X(D.meta.corte)}" y="${m.t}" width="${W - m.r - X(D.meta.corte)}" height="${H - m.t - m.b}"/>`;
  P.forEach((k, j) => {
    const s = serie[j];
    svg += `<path d="${linea(s, p => p.hi)}L${[...s].reverse().map(p => `${X(p.fecha).toFixed(1)},${Y(Math.max(0, p.lo)).toFixed(1)}`).join('L')}Z" style="fill:${colorCss(k)}" fill-opacity=".14"/>`;
  });
  D.encuestas.forEach(e => {
    const f = new Date((Date.parse(e.inicio) + Date.parse(e.fin)) / 2).toISOString().slice(0, 10);
    P.forEach(k => { const v = e[k]; if (v !== null && v !== '' && v !== undefined) svg += `<circle cx="${X(f)}" cy="${Y(+v)}" r="2.6" style="fill:${colorCss(k)}" fill-opacity=".55"/>`; });
  });
  P.forEach((k, j) => {
    const s = serie[j], antes = s.filter(p => Date.parse(p.fecha) <= corte), despues = s.filter(p => Date.parse(p.fecha) >= corte);
    svg += `<path d="${linea(antes, p => p.med)}" fill="none" style="stroke:${colorCss(k)}" stroke-width="2.4"/>`;
    svg += `<path d="${linea(despues, p => p.med)}" fill="none" style="stroke:${colorCss(k)}" stroke-width="2" stroke-dasharray="5 4"/>`;
  });
  // etiquetas directas al final, sin solaparse
  const fin = P.map((k, j) => ({ k, v: serie[j].at(-1).med, y: Y(serie[j].at(-1).med) })).sort((a, b) => a.y - b.y);
  for (let j = 1; j < fin.length; j++) if (fin[j].y - fin[j - 1].y < 15) fin[j].y = fin[j - 1].y + 15;
  fin.forEach(e => svg += `<text class="etq" x="${W - m.r + 6}" y="${e.y + 4}" font-size="${estrecho ? 11.5 : 13}"><tspan font-weight="700">${estrecho ? corto[e.k] : D.nombres[e.k]}</tspan> ${f1(e.v)}</text>`);
  svg += `<line class="cursor" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke-width="1.5" visibility="hidden"/>`;
  svg += `<rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/></svg>`;
  nodo.innerHTML = svg + '<div class="lectura" hidden></div>';

  const el = nodo.querySelector('svg'), cur = el.querySelector('.cursor'), lec = nodo.querySelector('.lectura');
  let actual = fechas.findIndex(f => Date.parse(f) >= corte);           // con el teclado se empieza en el día de corte
  const mostrar = j => {
    actual = j;
    const f = fechas[j], xx = X(f), r = el.getBoundingClientRect();
    cur.setAttribute('x1', xx); cur.setAttribute('x2', xx); cur.setAttribute('visibility', 'visible');
    lec.hidden = false;
    lec.innerHTML = `<b>${fecha(f)}${Date.parse(f) > corte ? ' (proyección)' : ''}</b><br>` +
      P.map((k, i) => `<span class="cuadro" style="background:${colorCss(k)}"></span>${D.nombres[k]} ${f1(serie[i][j].med)}`).join('<br>');
    const px = xx / W * r.width; lec.style.left = (px > r.width / 2 ? px - lec.offsetWidth - 12 : px + 12) + 'px';
  };
  const ocultar = () => { cur.setAttribute('visibility', 'hidden'); lec.hidden = true; };
  el.addEventListener('pointermove', ev => {
    const r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W;
    mostrar(Math.max(0, Math.min(fechas.length - 1, Math.round((x - m.l) / (W - m.l - m.r) * (fechas.length - 1)))));
  });
  el.addEventListener('pointerleave', () => { if (document.activeElement !== el) ocultar(); });
  el.addEventListener('focus', () => mostrar(actual));
  el.addEventListener('blur', ocultar);
  el.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') return ocultar();
    const paso = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    const j = paso ? actual + paso : ev.key === 'Home' ? 0 : ev.key === 'End' ? fechas.length - 1 : null;
    if (j === null) return;
    ev.preventDefault(); mostrar(Math.max(0, Math.min(fechas.length - 1, j)));
  });
}
