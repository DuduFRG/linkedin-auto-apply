/**
 * Filtros de modalidade (presencial, remoto, híbrido) e tipo de contrato.
 * O LinkedIn nem sempre respeita os filtros da URL, então cada vaga é conferida
 * pelo texto do topo da página antes da candidatura.
 */
(function (root) {
  'use strict';

  const LAA = (root.LAA = root.LAA || {});
  const T = LAA.T || (typeof require === 'function' ? require('./text.js') : null);

  // Chave da configuração, código da URL do LinkedIn e termos (normalizados) que a identificam.
  const WORKPLACE = [
    { id: 'onsite', setting: 'wtOnsite', code: '1', terms: ['presencial', 'on site', 'onsite', 'no local'] },
    { id: 'remote', setting: 'wtRemote', code: '2', terms: ['remoto', 'remota', 'remote', 'teletrabajo', 'en remoto'] },
    { id: 'hybrid', setting: 'wtHybrid', code: '3', terms: ['hibrido', 'hibrida', 'hybrid'] },
  ];
  const JOB_TYPES = [
    { id: 'F', setting: 'jtFull', terms: ['tempo integral', 'full time', 'jornada completa', 'tiempo completo', 'integral'] },
    { id: 'P', setting: 'jtPart', terms: ['meio periodo', 'part time', 'media jornada', 'tiempo parcial', 'jornada parcial'] },
    { id: 'C', setting: 'jtContract', terms: ['contrato', 'contract', 'pj', 'freelance', 'autonomo'] },
    { id: 'T', setting: 'jtTemp', terms: ['temporario', 'temporary', 'temporal'] },
    { id: 'I', setting: 'jtIntern', terms: ['estagio', 'internship', 'practicas', 'pasantia', 'trainee'] },
  ];

  /** Textos curtos (chips, linha de local) ou "Cidade (Remoto)". Frases longas não contam. */
  function detect(texts) {
    const workplace = new Set();
    const types = new Set();
    (texts || []).forEach((raw) => {
      const pieces = [];
      const full = T.normalize(raw);
      if (full && full.length <= 40) pieces.push(full);
      String(raw || '').replace(/\(([^)]{3,30})\)/g, (_, inner) => pieces.push(T.normalize(inner)));
      String(raw || '').split(/[·•|]/).forEach((part) => {
        const n = T.normalize(part);
        if (n && n.length <= 30) pieces.push(n);
      });
      pieces.forEach((p) => {
        WORKPLACE.forEach((w) => w.terms.forEach((term) => p === term && workplace.add(w.id)));
        JOB_TYPES.forEach((j) => j.terms.forEach((term) => p === term && types.add(j.id)));
      });
    });
    return {
      workplace: WORKPLACE.map((w) => w.id).filter((id) => workplace.has(id)),
      types: JOB_TYPES.map((j) => j.id).filter((id) => types.has(id)),
    };
  }

  function wantedWorkplace(s) {
    const list = WORKPLACE.filter((w) => s[w.setting]).map((w) => w.id);
    if (!list.length && s.remoteOnly) list.push('remote'); // opção antiga
    return list;
  }

  function wantedTypes(s) {
    return JOB_TYPES.filter((j) => s[j.setting]).map((j) => j.id);
  }

  /** null quando a vaga passa; senão a mensagem i18n do motivo. Sem informação na página, a vaga segue. */
  function mismatch(traits, settings) {
    const s = settings || {};
    const wp = wantedWorkplace(s);
    if (wp.length && traits.workplace.length && !traits.workplace.some((w) => wp.includes(w))) {
      return { key: 'filterWorkplace', params: { found: traits.workplace.join(', ') } };
    }
    const jt = wantedTypes(s);
    if (jt.length && traits.types.length && !traits.types.some((t) => jt.includes(t))) {
      return { key: 'filterJobType', params: { found: traits.types.join(', ') } };
    }
    return null;
  }

  /** Parâmetros f_WT e f_JT da busca do LinkedIn. */
  function urlParams(settings) {
    const s = settings || {};
    const wt = WORKPLACE.filter((w) => wantedWorkplace(s).includes(w.id)).map((w) => w.code);
    const jt = wantedTypes(s);
    return { f_WT: wt.join(','), f_JT: jt.join(',') };
  }

  const SETTINGS = [...WORKPLACE, ...JOB_TYPES].map((x) => x.setting);

  LAA.JobFilter = Object.freeze({ detect, mismatch, urlParams, SETTINGS });
})(typeof globalThis !== 'undefined' ? globalThis : this);

if (typeof module !== 'undefined') module.exports = globalThis.LAA.JobFilter;
