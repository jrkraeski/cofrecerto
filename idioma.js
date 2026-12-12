// Se o navegador do visitante esta em outro idioma, sugere a edicao certa, no idioma dele. Nunca redireciona sozinho.
(function () {
  const raiz = document.currentScript.dataset.raiz, pagina = document.documentElement.lang.slice(0, 2);
  const T = {
    en: ["Cofre Certo has an edition made for the United States, in English.", "See the US edition", "Close", "en/"],
    es: ["Cofre Certo tiene una edición en español, hecha para América Latina.", "Ver la edición en español", "Cerrar", "es/"],
    pt: ["O Cofre Certo tem uma edição em português, feita para o Brasil.", "Ver a edição brasileira", "Fechar", ""],
  };
  const guarda = v => { try { return v ? localStorage.setItem("cc_idioma", v) : localStorage.getItem("cc_idioma"); } catch (e) { return null; } };
  let quer = (navigator.language || "").slice(0, 2).toLowerCase();
  if (!T[quer]) quer = "en";
  document.querySelector(".idiomas").addEventListener("click", e => { if (e.target.closest("a")) guarda("1"); });   // quem ja escolheu nao precisa de aviso
  if (quer === pagina || guarda()) return;
  const t = T[quer], d = document.createElement("aside");
  d.className = "sugestao"; d.lang = quer; d.setAttribute("aria-label", t[1]);
  d.innerHTML = `<div class="faixa"><p>${t[0]}</p><a class="botao menor" href="${raiz + t[3]}">${t[1]}</a><button type="button">${t[2]}</button></div>`;
  d.querySelector("a").addEventListener("click", () => { guarda("1"); if (window.gtag) gtag("event", "sugestao_idioma", { idioma: quer }); });
  d.querySelector("button").addEventListener("click", () => { guarda("1"); d.remove(); });
  document.currentScript.after(d);
})();
