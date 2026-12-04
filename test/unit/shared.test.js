const test = require('node:test');
const assert = require('node:assert/strict');

require('../../extension/shared/constants.js');
const T = require('../../extension/shared/text.js');
const Profile = require('../../extension/shared/profile.js');
const Urls = require('../../extension/shared/search-url.js');

test('normalize removes accents, case and punctuation', () => {
  assert.equal(T.normalize('  Você tem CNH?  '), 'voce tem cnh');
  assert.equal(T.normalize('Anos de experiência (Premiere Pro)*'), 'anos de experiencia premiere pro');
});

test('cleanLabel de-duplicates screen-reader copies and required markers', () => {
  assert.equal(T.cleanLabel('Phone country code\nPhone country code'), 'Phone country code');
  assert.equal(T.cleanLabel('Email addressEmail address'), 'Email address');
  assert.equal(T.cleanLabel('How many years of experience? *'), 'How many years of experience?');
  assert.equal(T.cleanLabel('Cidade Required'), 'Cidade');
  assert.equal(T.cleanLabel('Do you have a car? Do you have a car?'), 'Do you have a car?');
});

test('questionKey shares answers between select and radio', () => {
  assert.equal(T.questionKey('select', 'Do you have a car?'), T.questionKey('radio', 'Do you have a car?'));
  assert.notEqual(T.questionKey('text', 'Do you have a car?'), T.questionKey('radio', 'Do you have a car?'));
  assert.equal(T.questionKey('number', 'Years?'), 'text:years');
});

test('matchOption handles yes/no across languages, numbers and partial text', () => {
  assert.equal(T.matchOption(['Sim', 'Não'], 'yes'), 0);
  assert.equal(T.matchOption(['Yes', 'No'], 'não'), 1);
  assert.equal(T.matchOption(['1', '2', '10'], '10'), 2);
  assert.equal(T.matchOption(['Native or bilingual', 'Professional', 'Limited'], 'professional'), 1);
  assert.equal(T.matchOption(['Brasil (+55)', 'Portugal (+351)'], '+55'), 0);
  assert.equal(T.matchOption(['Brazil (+55)', 'Portugal (+351)'], 'Brazil'), 0);
  assert.equal(T.matchOption(['A', 'B'], 'zzz'), -1);
  assert.equal(T.matchOption(['A', 'B'], ''), -1);
});

test('isPlaceholderOption detects LinkedIn placeholders', () => {
  assert.equal(T.isPlaceholderOption('Select an option', 'Select an option'), true);
  assert.equal(T.isPlaceholderOption('Selecione uma opção', 'x'), true);
  assert.equal(T.isPlaceholderOption('Yes', 'Yes'), false);
});

test('findSimilar suggests answers for near-identical questions', () => {
  const answers = {
    'text:how many years of experience do you have with adobe premiere': {
      label: 'How many years of experience do you have with Adobe Premiere?',
      value: '5',
    },
  };
  const hit = T.findSimilar(answers, 'text', 'How many years of experience with Adobe Premiere Pro?');
  assert.ok(hit);
  assert.equal(hit.entry.value, '5');
  assert.equal(T.findSimilar(answers, 'text', 'Expected salary?'), null);
  assert.equal(T.findSimilar(answers, 'choice', 'How many years of experience do you have with Adobe Premiere?'), null);
});

test('profile matcher maps common labels in EN / PT / ES', () => {
  const cases = {
    'Email address': 'email',
    'Endereço de e-mail': 'email',
    'Mobile phone number': 'phone',
    'Número de celular': 'phone',
    'Phone country code': 'phoneCountry',
    'Código do país': 'phoneCountry',
    'First name': 'firstName',
    'Sobrenome': 'lastName',
    'Nome completo': 'fullName',
    'City': 'city',
    'Cidade': 'city',
    'LinkedIn Profile': 'linkedinUrl',
    'Portfolio': 'website',
    'How many years of experience do you have?': null,
    'Nome da empresa atual': null,
  };
  Object.entries(cases).forEach(([label, field]) => {
    assert.equal(Profile.matchProfileField(label), field, label);
  });
  assert.equal(Profile.profileValue({ firstName: 'Ana', lastName: 'Lima' }, 'fullName'), 'Ana Lima');
});

test('search URL enforces Easy Apply and paginates', () => {
  const url = new URL(Urls.buildSearchUrl({ keyword: 'Editor de Vídeo', location: 'São Paulo', datePosted: 'week' }, 2));
  assert.equal(url.pathname, '/jobs/search/');
  assert.equal(url.searchParams.get('keywords'), 'Editor de Vídeo');
  assert.equal(url.searchParams.get('location'), 'São Paulo');
  assert.equal(url.searchParams.get('f_AL'), 'true');
  assert.equal(url.searchParams.get('f_TPR'), 'r604800');
  assert.equal(url.searchParams.get('start'), '50');
  assert.equal(Urls.jobIdFromUrl('https://www.linkedin.com/jobs/view/4012345678/?refId=x'), '4012345678');
  assert.equal(Urls.jobIdFromUrl('https://www.linkedin.com/jobs/search/?currentJobId=123&f_AL=true'), '123');
  assert.equal(Urls.jobIdFromUrl('https://www.linkedin.com/jobs/search-results/?currentJobId=4300000001'), '4300000001');
  assert.equal(Urls.jobIdFromUrl('urn:li:fsd_jobPosting:4300000002'), '4300000002');
});

test('link de busca colado: mantém geoId e filtros, força Easy Apply e pagina', () => {
  const pasted =
    'https://www.linkedin.com/jobs/search/?currentJobId=4496359865&geoId=104263468&keywords=videomaker&location=Balne%C3%A1rio%20Cambori%C3%BA&refId=x&trackingId=y&f_WT=2';
  const url = new URL(Urls.buildSearchUrl({ keyword: 'ignorado', location: 'Espanha', searchUrl: pasted }, 1));
  assert.equal(url.pathname, '/jobs/search/');
  assert.equal(url.searchParams.get('geoId'), '104263468');
  assert.equal(url.searchParams.get('location'), 'Balneário Camboriú');
  assert.equal(url.searchParams.get('keywords'), 'videomaker');
  assert.equal(url.searchParams.get('f_WT'), '2');
  assert.equal(url.searchParams.get('f_AL'), 'true');
  assert.equal(url.searchParams.get('start'), '25');
  assert.equal(url.searchParams.get('currentJobId'), null);
  assert.equal(url.searchParams.get('refId'), null);
  // Link inválido ou de outro site: cai na busca normal.
  const fallback = new URL(Urls.buildSearchUrl({ keyword: 'x', searchUrl: 'https://evil.example/jobs/search/?geoId=1' }, 0));
  assert.equal(fallback.hostname, 'www.linkedin.com');
  assert.equal(fallback.searchParams.get('geoId'), null);
  assert.equal(Urls.isSearchUrl('https://www.linkedin.com/jobs/search-results/?keywords=a&geoId=1'), true);
  assert.equal(Urls.isSearchUrl('https://www.linkedin.com/feed/'), false);
});

test('pasted answers: "=", "|" and spreadsheet tabs, yes/no stored as choice', () => {
  const rows = T.parseAnswerLines('Anos de experiência com Premiere? = 7\nVocê tem CNH? | Sim\nPretensão salarial\t6500\nlinha sem separador\n = vazio');
  assert.deepEqual(rows, [
    { label: 'Anos de experiência com Premiere?', value: '7' },
    { label: 'Você tem CNH?', value: 'Sim' },
    { label: 'Pretensão salarial', value: '6500' },
  ]);
  assert.equal(T.manualAnswerEntry('Você tem CNH?', 'Sim').key, 'choice:voce tem cnh');
  assert.equal(T.manualAnswerEntry('Pretensão salarial', '6500').key, 'text:pretensao salarial');
});

test('saved answers are found across field families', () => {
  const answers = { 'text:pretensao salarial': { value: '6500' } };
  assert.equal(T.findSavedAnswer(answers, 'choice:pretensao salarial', 'Pretensão salarial').entry.value, '6500');
  assert.equal(T.findSavedAnswer(answers, 'text:outra', 'Outra'), null);
});

test('filtro de vaga: modalidade e tipo de contrato lidos do topo da vaga (PT, EN, ES)', () => {
  const JF = require('../../extension/shared/job-filter.js');
  const pt = JF.detect(['Madri, Comunidade de Madrid, Espanha · há 2 semanas', 'Híbrido', 'Tempo integral']);
  assert.deepEqual(pt, { workplace: ['hybrid'], types: ['F'] });
  assert.deepEqual(JF.detect(['Barcelona (Remoto)', 'Meio período']), { workplace: ['remote'], types: ['P'] });
  assert.deepEqual(JF.detect(['Remote', 'Contract']), { workplace: ['remote'], types: ['C'] });
  assert.deepEqual(JF.detect(['Presencial', 'Jornada completa']), { workplace: ['onsite'], types: ['F'] });
  assert.deepEqual(JF.detect(['Estágio', 'Temporário']), { workplace: [], types: ['T', 'I'] });
  // Palavra solta numa frase longa não conta.
  assert.deepEqual(JF.detect(['Empresa remota com escritórios presenciais em várias cidades do mundo inteiro e muito mais']), { workplace: [], types: [] });

  const only = { wtRemote: true };
  assert.equal(JF.mismatch(pt, only).key, 'filterWorkplace');
  assert.equal(JF.mismatch({ workplace: ['remote'], types: ['F'] }, only), null);
  assert.equal(JF.mismatch({ workplace: [], types: [] }, only), null, 'sem informação: segue');
  assert.equal(JF.mismatch({ workplace: ['remote'], types: ['P'] }, { wtRemote: true, jtFull: true }).key, 'filterJobType');
  assert.equal(JF.mismatch(pt, {}), null, 'sem filtro marcado: tudo vale');
  assert.equal(JF.mismatch(pt, { remoteOnly: true }).key, 'filterWorkplace', 'opção antiga continua valendo');

  const Urls = require('../../extension/shared/search-url.js');
  const u = new URL(Urls.buildSearchUrl({ keyword: 'x', wtRemote: true, wtHybrid: true, jtFull: true, jtPart: true }, 0));
  assert.equal(u.searchParams.get('f_WT'), '2,3');
  assert.equal(u.searchParams.get('f_JT'), 'F,P');
  const pasted = new URL(Urls.buildSearchUrl({ searchUrl: 'https://www.linkedin.com/jobs/search/?geoId=1&f_WT=1', wtRemote: true }, 0));
  assert.equal(pasted.searchParams.get('f_WT'), '2', 'filtro do painel vale também no link colado');
});
