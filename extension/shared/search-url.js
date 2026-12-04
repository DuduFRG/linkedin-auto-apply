/**
 * Builds LinkedIn job search URLs. `f_AL=true` restricts results to Easy Apply.
 */
(function (root) {
  'use strict';

  const LAA = (root.LAA = root.LAA || {});
  const BASE = 'https://www.linkedin.com';

  const DATE_POSTED = Object.freeze({
    any: null,
    day: 'r86400',
    week: 'r604800',
    month: 'r2592000',
  });

  const DROP = ['currentJobId', 'start', 'refId', 'trackingId', 'eBP', 'origin', 'originToLandingJobPostings'];

  /** true para um link de busca de vagas do LinkedIn (layout antigo ou novo). */
  function isSearchUrl(value) {
    try {
      const u = new URL(String(value || '').trim());
      return u.protocol === 'https:' && /(^|\.)linkedin\.com$/.test(u.hostname) && /^\/jobs\/(search|search-results)\/?$/.test(u.pathname);
    } catch (_) {
      return false;
    }
  }

  /**
   * Link colado pelo usuário: o LinkedIn ignora o texto de localização da URL e usa a
   * última cidade da conta, mas respeita o geoId que vem no link da própria busca dele.
   * Mantém filtros e localização, força Easy Apply e controla a paginação.
   */
  function fromPastedUrl(value, page, settings) {
    const u = new URL(String(value).trim());
    DROP.forEach((k) => u.searchParams.delete(k));
    u.searchParams.set('f_AL', 'true');
    applyFilters(u.searchParams, settings);
    const pageSize = (LAA.C && LAA.C.LIMITS.PAGE_SIZE) || 25;
    if (page > 0) u.searchParams.set('start', String(page * pageSize));
    return `${BASE}${u.pathname}?${u.searchParams.toString()}`;
  }

  /** Modalidade e tipo de contrato marcados no painel (vazio = todos). */
  function applyFilters(params, settings) {
    const JF = LAA.JobFilter || (typeof require === 'function' ? require('./job-filter.js') : null);
    if (!JF) return;
    const { f_WT: wt, f_JT: jt } = JF.urlParams(settings);
    if (wt) params.set('f_WT', wt);
    if (jt) params.set('f_JT', jt);
  }

  function buildSearchUrl(settings, page = 0) {
    if (settings.searchUrl && isSearchUrl(settings.searchUrl)) return fromPastedUrl(settings.searchUrl, page, settings);
    const params = new URLSearchParams();
    params.set('keywords', String(settings.keyword || '').trim());
    if (settings.location && String(settings.location).trim()) {
      params.set('location', String(settings.location).trim());
    }
    params.set('f_AL', 'true');
    const tpr = DATE_POSTED[settings.datePosted];
    if (tpr) params.set('f_TPR', tpr);
    applyFilters(params, settings);
    params.set('sortBy', 'DD');
    const pageSize = (LAA.C && LAA.C.LIMITS.PAGE_SIZE) || 25;
    if (page > 0) params.set('start', String(page * pageSize));
    return `${BASE}/jobs/search/?${params.toString()}`;
  }

  function buildJobUrl(jobId) {
    return `${BASE}/jobs/view/${encodeURIComponent(jobId)}/`;
  }

  function jobIdFromUrl(url) {
    const s = String(url || '');
    const view = s.match(/\/jobs\/view\/(\d+)/);
    if (view) return view[1];
    const current = s.match(/[?&]currentJobId=(\d+)/);
    if (current) return current[1];
    const urn = s.match(/jobPosting(?::|%3A)(\d{6,})/i);
    return urn ? urn[1] : null;
  }

  LAA.Urls = Object.freeze({ isSearchUrl, buildSearchUrl, buildJobUrl, jobIdFromUrl, DATE_POSTED });
})(typeof globalThis !== 'undefined' ? globalThis : this);

if (typeof module !== 'undefined') module.exports = globalThis.LAA.Urls;
