import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Minimal React runtime with hook state and mount effects.
 *
 * The plugin is a plain-JS lazy-CJS client module; the browser supplies the
 * real React and the shared primitive atoms from its module table. This
 * harness runs the slot components directly, keeps state between rerenders,
 * and lets the test drive controls, save flows and locale switches without a
 * browser. Child components stay as elements, so a tree walk inspects the
 * props the page passes to the native atoms.
 */
function createReactHarness() {
  let instance = null;

  const depsChanged = (previous, next) =>
    previous === undefined ||
    next === undefined ||
    previous.length !== next.length ||
    previous.some((value, index) => !Object.is(value, next[index]));

  const React = {
    Fragment: Symbol('react.fragment'),
    createElement(type, props, ...children) {
      const renderedChildren = children.length === 0 ? undefined : children.length === 1 ? children[0] : children;
      return { type, props: { ...(props ?? {}), children: renderedChildren } };
    },
    useState(initial) {
      const current = instance;
      const index = current.cursor++;
      if (!(index in current.hooks)) {
        current.hooks[index] = { value: typeof initial === 'function' ? initial() : initial };
      }
      const hook = current.hooks[index];
      const setState = (next) => {
        const value = typeof next === 'function' ? next(hook.value) : next;
        if (!Object.is(value, hook.value)) {
          hook.value = value;
          current.dirty = true;
        }
      };
      return [hook.value, setState];
    },
    useEffect(effect, deps) {
      const current = instance;
      const index = current.cursor++;
      const hook = current.hooks[index] ?? (current.hooks[index] = {});
      if (depsChanged(hook.deps, deps)) {
        hook.effect = effect;
        hook.deps = deps;
        current.pendingEffects.push(hook);
      }
    },
    useMemo(factory, deps) {
      const current = instance;
      const index = current.cursor++;
      const hook = current.hooks[index] ?? (current.hooks[index] = {});
      if (depsChanged(hook.deps, deps)) {
        hook.value = factory();
        hook.deps = deps;
      }
      return hook.value;
    },
    useCallback(fn, deps) {
      return React.useMemo(() => fn, deps);
    },
    useRef(initial) {
      const current = instance;
      const index = current.cursor++;
      return current.hooks[index] ?? (current.hooks[index] = { current: initial });
    },
  };

  function renderOnce() {
    instance.cursor = 0;
    instance.dirty = false;
    instance.pendingEffects = [];
    return instance.component(instance.props);
  }

  return {
    React,
    render(component, props) {
      if (instance === null) {
        instance = { component, props, hooks: [], cursor: 0, dirty: false, pendingEffects: [] };
      } else {
        instance.component = component;
        instance.props = props;
      }
      return renderOnce();
    },
    rerender() {
      return renderOnce();
    },
    flushEffects() {
      const pending = instance.pendingEffects;
      instance.pendingEffects = [];
      for (const hook of pending) {
        if (typeof hook.cleanup === 'function') hook.cleanup();
        const cleanup = hook.effect();
        hook.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      }
    },
    unmount() {
      if (instance === null) return;
      for (const hook of instance.hooks) {
        if (typeof hook?.cleanup === 'function') hook.cleanup();
      }
      instance = null;
    },
  };
}

function createPrimitives() {
  const primitives = {};
  for (const name of [
    'Button',
    'Tooltip',
    'IconSettingsOutlineRegular',
    'IconRefreshOutlineRegular',
    'SegmentedTabs',
    'Switch',
    'Input',
    'Menu',
  ]) {
    const component = function Primitive(props) {
      return { type: `primitive:${name}`, props };
    };
    Object.defineProperty(component, 'name', { value: name });
    primitives[name] = component;
  }
  return primitives;
}

let loadSequence = 0;

async function loadClient() {
  const harness = createReactHarness();
  const primitives = createPrimitives();
  const storage = new Map();
  const windowListeners = new Map();
  const dispatched = [];
  let captured = null;
  globalThis.window = {
    __ModuleLoader__: {
      load(definition) {
        captured = definition;
      },
    },
    localStorage: {
      getItem: (key) => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, value) => {
        storage.set(key, String(value));
      },
      removeItem: (key) => {
        storage.delete(key);
      },
    },
    dispatched,
    addEventListener(type, listener) {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      windowListeners.get(type)?.delete(listener);
    },
    dispatchEvent(event) {
      dispatched.push(event.type ?? String(event));
      for (const listener of [...(windowListeners.get(event.type) ?? [])]) listener(event);
      return true;
    },
  };
  const query = `?test=${Date.now()}-${loadSequence++}`;
  await import(`${pathToFileURL(new URL('../client.js', import.meta.url).pathname).href}${query}`);
  assert.ok(captured !== null, 'the module registered itself with the loader');
  assert.equal(captured.id, '@kara/dsh-token-usage');
  const exports = captured.factory((specifier) => {
    if (specifier === 'react') return harness.React;
    if (specifier === '@deepseek-ai/dsh-client-ui-primitives/client') return primitives;
    throw new Error(`unexpected require: ${specifier}`);
  });
  assert.deepEqual(exports.inject, ['slots', 'locale']);
  return { exports, harness, primitives, storage, window: globalThis.window };
}

function fakeContext({ active = 'pt', configForms, pluginNavigation } = {}) {
  const state = { active };
  const dictionaries = {};
  const services = new Map();
  if (configForms !== undefined) services.set('configForms', configForms);
  if (pluginNavigation !== undefined) services.set('pluginNavigation', pluginNavigation);
  const registrations = [];
  const ctx = {
    locale: {
      register(namespace, dicts) {
        dictionaries[namespace] = dicts;
        return () => {};
      },
      bind(namespace) {
        return (key, params) => {
          const table = dictionaries[namespace] ?? {};
          const template = table[state.active]?.[key] ?? table.en?.[key] ?? key;
          if (params === undefined) return template;
          return template.replace(/\{(\w+)\}/g, (match, name) =>
            name in params ? String(params[name]) : match,
          );
        };
      },
      getLocale() {
        return { active: state.active };
      },
    },
    effect: (callback) => callback(),
    slots: {
      inject: (_key, callback) => callback(),
      register: (options, component) => {
        registrations.push({ options, component });
        return () => {};
      },
    },
    get(name) {
      return services.get(name);
    },
  };
  return { ctx, registrations, dictionaries, state, services };
}

function walk(node, predicate, found = []) {
  if (node === null || node === undefined || typeof node !== 'object') return found;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, predicate, found);
    return found;
  }
  if (predicate(node)) found.push(node);
  const children = node.props?.children;
  if (children !== undefined) walk(children, predicate, found);
  return found;
}

function findAllByType(tree, type) {
  return walk(tree, (node) => node.type === type);
}

function findFirst(tree, predicate) {
  return walk(tree, predicate)[0];
}

function collectText(node, found = []) {
  if (typeof node === 'string' || typeof node === 'number') {
    found.push(String(node));
    return found;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectText(child, found);
    return found;
  }
  if (node === null || node === undefined || typeof node !== 'object') return found;
  collectText(node.props?.children, found);
  return found;
}

function textOf(tree) {
  return collectText(tree).join(' ').replace(/\u00a0/g, ' ');
}

function renderChild(tree, name) {
  const node = findFirst(tree, (item) => item.type?.name === name);
  assert.ok(node, `${name} element exists`);
  return node.type(node.props);
}

function findRegistration(registrations, name) {
  const found = registrations.find((item) => item.options.name === name);
  assert.ok(found, `registered slot ${name}`);
  return found;
}

function renderSlot(harness, registration, t, extra = {}) {
  const injected = typeof registration.options.inject === 'function' ? registration.options.inject() : {};
  return harness.render(registration.component, { ...injected, t, ...extra });
}

function fixtureAccount(id, displayName) {
  return {
    id,
    displayName,
    adapter: 'command-code',
    remoteStatus: 'ok',
    credentialConfigured: true,
    hasUsage: true,
    plan: 'Pro',
    period: { start: '2026-12-01T00:00:00Z', end: '2026-12-31T23:59:59Z' },
    requests: 12,
    windows: [
      { id: 'fiveHour', usedUsd: 1.2, capUsd: 10, source: 'provider', resetsAt: Date.now() + 3_600_000 },
      { id: 'weekly', usedUsd: 4, capUsd: 35, source: 'provider', resetsAt: Date.now() + 86_400_000 },
      { id: 'monthly', usedUsd: 10, capUsd: 70, source: 'provider', resetsAt: Date.now() + 172_800_000 },
    ],
    credits: { monthlyRemaining: 60, purchasedRemaining: 5 },
    purchased: { remaining: 5, spentToday: 1 },
    cycleTotals: { cost: 10, purchased: 1 },
    moat: null,
    periods: {
      today: { usd: 1, requests: 2, tokens: { total: 1000 }, localUsd: 1, usdSource: 'provider' },
      last7: { usd: 3, requests: 5, tokens: { total: 3000 }, localUsd: 3, usdSource: 'provider' },
      cycle: { usd: 10, requests: 12, tokens: { total: 12000 }, localUsd: 10, usdSource: 'provider' },
      all: { usd: 10, requests: 12, tokens: { total: 12000 }, localUsd: 10, usdSource: 'provider' },
    },
    modelsByPeriod: {
      today: [
        { model: 'deepseek/deepseek-v4.1-flash', requests: 2, usd: 1, tokens: { input: 100, output: 50, cacheRead: 10 } },
      ],
      last7: [],
      cycle: [
        { model: 'deepseek/deepseek-v4.1-flash', requests: 12, usd: 10, tokens: { input: 600, output: 300, cacheRead: 60 } },
      ],
      all: [],
    },
    days: [
      {
        date: '2026-12-15',
        usd: 2,
        requests: 3,
        tokens: { total: 2000, input: 1000, output: 500, cacheRead: 500 },
        models: [
          { model: 'deepseek/deepseek-v4.1-flash', requests: 3, usd: 2, tokens: { input: 1, output: 1, cacheRead: 1 } },
        ],
      },
    ],
    cycles: [],
    notes: [],
    reconciliation: null,
  };
}

function fixturePayload(accounts = [fixtureAccount('command-code', 'Command Code')]) {
  return {
    accounts,
    scan: { state: 'idle', done: 0, total: 0, errors: 0 },
    remote: { status: 'ok', fetchedAt: Date.now() - 60_000, errors: {} },
    notes: [],
  };
}

function panelIdsOf(tree) {
  const ids = walk(tree, (node) => typeof node.props?.['data-panel'] === 'string').map((node) => node.props['data-panel']);
  for (const [id, name] of [
    ['purchased', 'PurchasedCard'],
    ['moat', 'MoatCard'],
    ['cycles', 'CyclesSection'],
  ]) {
    if (findFirst(tree, (node) => node.type?.name === name)) ids.push(id);
  }
  return ids.sort();
}

const ALL_PANELS = {
  windows: true,
  periods: true,
  purchased: true,
  moat: true,
  reconciliation: true,
  daily: true,
  models: true,
  cycles: true,
};

function fullAccount() {
  const account = fixtureAccount('command-code', 'Command Code');
  account.moat = {
    membership: { label: 'MOAT', perMonthUsd: 5 },
    estimate: { savedUsd: 1, calls: 2, listUsd: 5, memberUsd: 4, savedShare: 0.2, models: ['deepseek/deepseek-v4.1-flash'] },
    applied: 'unavailable',
  };
  account.cycles = [
    {
      accountId: 'command-code',
      start: Date.now() - 86_400_000,
      end: Date.now(),
      spend: { monthly: 5, purchased: 1 },
      balances: { purchasedRemaining: 2 },
    },
  ];
  return account;
}

function settingsSnapshot(overrides = {}) {
  return {
    status: 'ready',
    value: {
      timeZone: 'America/Sao_Paulo',
      dataDir: '',
      refreshSeconds: 60,
      remote: {
        enabled: true,
        credential: '',
        baseURL: '',
        timeoutMs: 8000,
        cacheSeconds: 60,
        creditsHistory: true,
        cyclesKept: 24,
      },
      panels: {
        windows: true,
        periods: true,
        purchased: true,
        moat: true,
        reconciliation: true,
        daily: true,
        models: true,
        cycles: true,
      },
      accounts: [],
    },
    base: undefined,
    user: undefined,
    revision: 4,
    writable: true,
    ...overrides,
  };
}

function applySettingOp(section, op) {
  if (op.op === 'unset') return section;
  const next = structuredClone(section);
  let target = next;
  for (let index = 0; index < op.path.length - 1; index++) {
    const key = op.path[index];
    if (target[key] === null || typeof target[key] !== 'object') target[key] = {};
    target = target[key];
  }
  target[op.path[op.path.length - 1]] = op.value;
  return next;
}

function fakeForm(initial = settingsSnapshot()) {
  let snapshot = initial;
  const listeners = new Set();
  const form = {
    getSnapshotCalls: 0,
    subscribeCalls: 0,
    mutations: [],
    accepted: true,
    getSnapshot() {
      form.getSnapshotCalls += 1;
      return snapshot;
    },
    subscribe(listener) {
      form.subscribeCalls += 1;
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async mutate(ops, revision) {
      form.mutations.push({ ops, revision });
      if (!form.accepted) return false;
      let value = snapshot.value;
      for (const op of ops) value = applySettingOp(value, op);
      snapshot = { ...snapshot, value, revision: (snapshot.revision ?? 0) + 1 };
      for (const listener of [...listeners]) listener();
      return true;
    },
    push(next) {
      snapshot = next;
      for (const listener of [...listeners]) listener();
    },
  };
  return form;
}

test('the client registers the sidebar entry, settings page and main panel', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations, state } = fakeContext({ active: 'pt' });
  exports.apply(ctx, { refreshSeconds: 60 });

  assert.equal(registrations.length, 3);
  const panel = findRegistration(registrations, 'main');
  const icon = findRegistration(registrations, 'sidebar.panellist');
  const settings = findRegistration(registrations, 'plugins.bundle.config');

  assert.equal(panel.options.key, 'token-usage');
  assert.equal(panel.options.locale, 'token-usage');
  assert.equal(icon.options.id, 'token-usage');
  assert.equal(icon.options.order, 20);
  assert.equal(icon.options.locale, 'token-usage');
  assert.equal(typeof icon.options.label, 'function');
  assert.equal(icon.options.label(), 'Consumo');
  state.active = 'en';
  assert.equal(icon.options.label(), 'Usage');

  const iconTree = icon.component({ size: 18, active: true });
  assert.equal(iconTree.type, 'svg');
  assert.equal(iconTree.props.width, 18);

  assert.equal(settings.options.key, '@kara/dsh-token-usage');
  assert.equal(settings.options.locale, 'token-usage');
  assert.equal(typeof settings.options.inject, 'function');
  assert.equal(typeof settings.options.inject().getConfigForm, 'function');
  assert.equal(registrations.some((item) => item.name === 'sidebar.footer.action'), false);

  const injected = panel.options.inject();
  assert.equal(injected.refreshSeconds, 60);
  assert.equal(typeof injected.openSettings, 'function');
  assert.equal(typeof injected.getLocale, 'function');
  assert.equal(injected.openSettings(), false, 'no pluginNavigation means the shortcut reports failure');
  assert.equal(injected.getLocale(), 'en');
  state.active = 'zh';
  assert.equal(injected.getLocale(), 'zh', 'the locale getter follows the active host locale');
  harness.unmount();
});

test('the panel keeps the header, gear and localized loading state before payload', async () => {
  const { exports, harness, primitives } = await loadClient();
  const { ctx, registrations, state } = fakeContext({ active: 'pt' });
  exports.apply(ctx, { refreshSeconds: 60 });
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const injected = panel.options.inject();
  let tree = renderSlot(harness, panel, t);

  assert.equal(tree.type, 'section');
  assert.equal(tree.props['data-token-usage-panel'], true);
  assert.ok(textOf(tree).includes('Uso e consumo'));
  assert.ok(textOf(tree).includes('Carregando o consumo'));
  assert.equal(walk(tree, (node) => node.props?.['data-day'] !== undefined).length, 0);

  const gear = findFirst(tree, (node) => node.props?.['data-plugin-settings-shortcut'] === true);
  assert.ok(gear, 'the settings gear is rendered');
  assert.equal(gear.type, primitives.Button, 'the gear uses the native Button');
  assert.equal(gear.props.variant, 'ghost');
  assert.equal(gear.props.size, undefined, 'the gear uses the default md size');
  assert.equal(gear.props['aria-label'], 'Abrir configurações');
  assert.equal(gear.props.icon.type, primitives.IconSettingsOutlineRegular);
  assert.equal(gear.props.icon.props.size, 18);

  const refresh = findFirst(tree, (node) => node.props?.['data-refresh'] === true);
  assert.ok(refresh, 'the refresh action is rendered');
  assert.equal(refresh.type, primitives.Button);
  assert.equal(refresh.props.variant, 'ghost');
  assert.equal(refresh.props.size, undefined, 'refresh uses the default md size');
  assert.equal(refresh.props['aria-label'], 'Atualizar');
  assert.equal(refresh.props.children, undefined, 'refresh is icon-only');
  assert.equal(refresh.props.icon.type, primitives.IconRefreshOutlineRegular);
  assert.equal(refresh.props.icon.props.size, 18);
  assert.equal(refresh.props.disabled, true, 'refresh is disabled while the panel is loading');

  const gearTooltip = findFirst(
    tree,
    (node) => node.type === primitives.Tooltip && node.props.label === 'Abrir configurações',
  );
  assert.ok(gearTooltip, 'the gear has a tooltip');
  assert.equal(gearTooltip.props.children.props['data-plugin-settings-shortcut'], true);
  const refreshTooltip = findFirst(tree, (node) => node.type === primitives.Tooltip && node.props.label === 'Atualizar');
  assert.ok(refreshTooltip, 'refresh has a tooltip');
  assert.equal(refreshTooltip.props.children.props['data-refresh'], true);

  const header = findFirst(tree, (node) => node.type === 'header');
  const actionGroup = findFirst(
    header,
    (node) =>
      node.type === 'div' &&
      node.props?.style?.flexWrap === 'nowrap' &&
      node.props?.style?.gap === 8 &&
      walk(node, (item) => item === refresh).length > 0 &&
      walk(node, (item) => item === gear).length > 0,
  );
  assert.ok(actionGroup, 'refresh and settings share one non-wrapping action group');
  const groupButtons = walk(actionGroup, (node) => node.type === primitives.Button);
  assert.deepEqual(groupButtons, [refresh, gear], 'refresh is on the left and the gear is last');
  const headerButtons = walk(header, (node) => node.type === primitives.Button);
  assert.equal(headerButtons.at(-1), gear, 'the gear is the last header action');

  gear.props.onClick();
  tree = harness.rerender();
  assert.ok(textOf(tree).includes('As configurações estão indisponíveis no momento.'));

  tree = renderSlot(harness, panel, t, { openSettings: () => true });
  const workingGear = findFirst(tree, (node) => node.props?.['data-plugin-settings-shortcut'] === true);
  workingGear.props.onClick();
  tree = harness.rerender();
  assert.ok(!textOf(tree).includes('As configurações estão indisponíveis no momento.'));

  const openCalls = [];
  const withNavigation = fakeContext({
    active: 'en',
    pluginNavigation: {
      openBundle(name) {
        openCalls.push(name);
        return true;
      },
    },
  });
  exports.apply(withNavigation.ctx, { refreshSeconds: 60 });
  const mainWithNavigation = findRegistration(withNavigation.registrations, 'main');
  const openSettings = mainWithNavigation.options.inject().openSettings;
  assert.equal(openSettings(), true);
  assert.deepEqual(openCalls, ['@kara/dsh-token-usage']);
  harness.unmount();
});

test('the panel follows the host locale without a language picker or localStorage override', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations, dictionaries, state } = fakeContext({ active: 'pt' });
  exports.apply(ctx, { refreshSeconds: 60 });
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');

  assert.deepEqual(Object.keys(dictionaries['token-usage']).sort(), ['en', 'es', 'pt', 'zh']);
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  assert.ok(!source.includes('token-usage:language'));
  assert.ok(!source.includes('LANGUAGES'));
  assert.ok(!source.includes('LanguageIcon'));
  assert.ok(!source.includes('pt-BR'));
  assert.ok(!source.includes("t('language')"));
  assert.ok(!Object.hasOwn(dictionaries['token-usage'].en, 'language'));

  for (const active of ['pt', 'en', 'es', 'zh']) {
    state.active = active;
    const tree = renderSlot(harness, panel, t);
    const expected = dictionaries['token-usage'][active].title;
    assert.equal(tree.props['aria-label'], expected, `${active} aria-label`);
    assert.ok(textOf(tree).includes(expected), `${active} title`);
  }
  harness.unmount();
});

test('the dictionaries carry the same keys and placeholders in en, pt, es and zh', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, dictionaries } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const dicts = dictionaries['token-usage'];
  assert.deepEqual(Object.keys(dicts).sort(), ['en', 'es', 'pt', 'zh']);
  const enKeys = Object.keys(dicts.en).sort();
  const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const locale of ['pt', 'es', 'zh']) {
    assert.deepEqual(Object.keys(dicts[locale]).sort(), enKeys, `${locale} key parity`);
    for (const key of enKeys) {
      assert.equal(typeof dicts[locale][key], 'string', `${locale}.${key} is a string`);
      assert.ok(dicts[locale][key].length > 0, `${locale}.${key} is not empty`);
      assert.deepEqual(placeholders(dicts[locale][key]), placeholders(dicts.en[key]), `${locale}.${key} placeholders`);
    }
  }
  assert.equal(dicts.en.tokens, 'tokens');
  assert.equal(dicts.en.purchased, 'Bought');
  assert.equal(dicts.en.purchasedLabel, 'purchased');
  assert.equal(dicts.pt.purchasedLabel, 'comprado');

  // No dictionary repeats a key; duplicates silently overwrite and split the copy.
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  for (const locale of ['en', 'pt', 'es', 'zh']) {
    const start = source.indexOf(`    const ${locale} = {`);
    const end = source.indexOf('\n    };', start);
    const block = source.slice(start, end);
    const keys = [...block.matchAll(/^      ([A-Za-z0-9_]+):/gm)].map((match) => match[1]);
    assert.equal(new Set(keys).size, keys.length, `${locale} has no duplicate keys`);
  }
  const usage = [...source.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)].map((match) => match[1]);
  for (const key of new Set(usage)) assert.ok(enKeys.includes(key), `client t() key ${key} exists in en`);
  harness.unmount();
});

test('the provider picker is a searchable select and remembers the account', async () => {
  const { exports, harness, primitives, storage } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'pt' });
  exports.apply(ctx, { refreshSeconds: 60 });
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');

  const single = renderSlot(harness, panel, t, { initialData: fixturePayload() });
  assert.equal(findAllByType(single, primitives.SegmentedTabs).length, 1, 'only the period control has tabs');
  assert.equal(walk(single, (node) => node.type?.name === 'SearchableSelect').length, 0, 'one account hides the picker');
  harness.unmount();

  const twoAccounts = [
    fixtureAccount('command-code', 'Command Code'),
    fixtureAccount('second', 'Second Provider'),
  ];
  let tree = renderSlot(harness, panel, t, { initialData: fixturePayload(twoAccounts) });
  const selects = walk(tree, (node) => node.type?.name === 'SearchableSelect');
  assert.equal(selects.length, 1, 'two accounts show one provider select');
  const select = selects[0];
  assert.equal(select.props.label, 'Provedor');
  assert.equal(select.props.value, 'command-code');
  assert.deepEqual(select.props.options, [
    { value: 'command-code', label: 'Command Code' },
    { value: 'second', label: 'Second Provider' },
  ]);
  assert.equal(select.props.placeholder, 'Escolha um provedor');
  assert.equal(select.props.searchLabel, 'Buscar provedores');
  assert.equal(select.props.emptyMessage, 'Nenhum provedor encontrado');
  assert.equal(select.props.clearLabel, 'Limpar busca');
  assert.equal(typeof select.props.onChange, 'function');

  select.props.onChange('second');
  tree = harness.rerender();
  assert.equal(storage.get('token-usage:account'), 'second');
  const updated = walk(tree, (node) => node.type?.name === 'SearchableSelect')[0];
  assert.equal(updated.props.value, 'second');

  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  assert.ok(source.includes('data-searchable-select'));
  assert.ok(source.includes('search: {'));
  assert.ok(source.includes('token-usage:account'));
  assert.ok(!source.includes("h('button'"));
  assert.ok(!source.includes('rgba('));
  harness.unmount();
});

test('the period control is native segmented tabs with a matching tabpanel', async () => {
  const { exports, harness, primitives } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'pt' });
  exports.apply(ctx, { refreshSeconds: 60 });
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  let tree = renderSlot(harness, panel, t, { initialData: fixturePayload() });

  const tabs = findAllByType(tree, primitives.SegmentedTabs);
  assert.equal(tabs.length, 1);
  const periodTabs = tabs[0];
  assert.equal(periodTabs.props.label, 'Período');
  assert.equal(periodTabs.props.value, 'cycle');
  assert.deepEqual(
    periodTabs.props.items.map((item) => item.label),
    ['Hoje', 'Últimos 7 dias', 'Ciclo', 'Tudo'],
  );
  for (const item of periodTabs.props.items) {
    assert.equal(typeof item.id, 'string');
    assert.equal(typeof item.panelId, 'string');
    assert.ok(item.id.length > 0 && item.panelId.length > 0);
  }
  let tabpanel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  assert.equal(tabpanel.props.id, 'token-usage-period-panel-cycle');
  assert.equal(tabpanel.props['aria-labelledby'], 'token-usage-period-tab-cycle');

  const chart = renderChild(tree, 'DayChart');
  const dayBars = walk(chart, (node) => node.props?.['data-day'] !== undefined);
  assert.equal(dayBars.length, 1);
  assert.equal(dayBars[0].type, primitives.Button, 'day bars use the native Button');
  assert.equal(dayBars[0].props['aria-pressed'], false);
  assert.equal(dayBars[0].props.title.replace(/\u00a0/g, ' '), 'ter., 15/12: US$ 2,00 · 2 mil tokens');

  periodTabs.props.onChange('today');
  tree = harness.rerender();
  const activeTabs = findAllByType(tree, primitives.SegmentedTabs)[0];
  assert.equal(activeTabs.props.value, 'today');
  tabpanel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  assert.equal(tabpanel.props.id, 'token-usage-period-panel-today');
  assert.equal(tabpanel.props['aria-labelledby'], 'token-usage-period-tab-today');
  harness.unmount();
});

test('the panel formats money and days with the active host locale', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations, state } = fakeContext({ active: 'pt' });
  exports.apply(ctx, { refreshSeconds: 60 });
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');

  state.active = 'pt';
  let tree = renderSlot(harness, panel, t, { initialData: fixturePayload() });
  assert.ok(textOf(tree).includes('US$ 10,00'), 'pt formats USD as US$ 10,00');
  let chart = renderChild(tree, 'DayChart');
  assert.ok(textOf(chart).includes('15/12'), 'pt formats the day as 15/12');

  state.active = 'en';
  tree = harness.rerender();
  assert.ok(textOf(tree).includes('$10.00'), 'en formats USD as $10.00');
  chart = renderChild(tree, 'DayChart');
  assert.ok(textOf(chart).includes('12/15'), 'en formats the day as 12/15');
  assert.ok(!textOf(tree).includes('US$'));
  harness.unmount();
});

test('the settings page is registered at bundle level and reads configForms', async () => {
  const { exports, harness, primitives } = await loadClient();
  const form = fakeForm();
  const getCalls = [];
  const configForms = {
    get(namespace) {
      getCalls.push(namespace);
      return form;
    },
  };
  const { ctx, registrations } = fakeContext({ active: 'pt', configForms });
  exports.apply(ctx, { refreshSeconds: 60 });
  const settings = findRegistration(registrations, 'plugins.bundle.config');
  assert.equal(settings.options.key, '@kara/dsh-token-usage');
  const t = ctx.locale.bind('token-usage');
  let tree = renderSlot(harness, settings, t, { view: 'page' });
  harness.flushEffects();
  tree = harness.rerender();

  assert.equal(tree.props['data-plugin-settings'], true, 'the settings root carries the marker');
  assert.ok(getCalls.includes('token-usage'), 'reads the token-usage namespace');
  assert.ok(form.getSnapshotCalls > 0);
  assert.equal(form.subscribeCalls, 1);

  const tabs = findAllByType(tree, primitives.SegmentedTabs);
  assert.equal(tabs.length, 1, 'settings use one SegmentedTabs control');
  assert.equal(tabs[0].props.label, 'Categorias das configurações');
  assert.equal(tabs[0].props.value, 'general');
  assert.deepEqual(
    tabs[0].props.items.map((item) => ({ value: item.value, label: item.label, id: item.id, panelId: item.panelId })),
    [
      {
        value: 'general',
        label: 'Geral',
        id: 'token-usage-settings-tab-general',
        panelId: 'token-usage-settings-panel-general',
      },
      {
        value: 'remote',
        label: 'Remoto',
        id: 'token-usage-settings-tab-remote',
        panelId: 'token-usage-settings-panel-remote',
      },
      {
        value: 'options',
        label: 'Opções',
        id: 'token-usage-settings-tab-options',
        panelId: 'token-usage-settings-panel-options',
      },
    ],
  );

  const generalPanel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  assert.equal(generalPanel.props.id, 'token-usage-settings-panel-general');
  assert.equal(generalPanel.props['aria-labelledby'], 'token-usage-settings-tab-general');

  const generalInputs = findAllByType(generalPanel, primitives.Input);
  assert.equal(generalInputs.length, 2);
  const timeZone = generalInputs.find((input) => input.props.id === 'token-usage-setting-time-zone');
  const refresh = generalInputs.find((input) => input.props.id === 'token-usage-setting-refresh-seconds');
  assert.ok(timeZone && refresh);
  assert.equal(timeZone.props.type, 'text');
  assert.equal(timeZone.props.value, 'America/Sao_Paulo');
  assert.equal(refresh.props.type, 'number');
  assert.equal(refresh.props.value, '60');
  assert.equal(refresh.props.min, 10);
  assert.equal(refresh.props.max, 3600);
  assert.equal(findAllByType(generalPanel, primitives.Switch).length, 0);
  const labels = walk(generalPanel, (node) => node.type === 'label').map((label) => textOf(label));
  assert.ok(labels.includes('Fuso horário'));
  assert.ok(labels.includes('Intervalo de atualização (segundos)'));
  assert.ok(textOf(tree).includes('Contas, dataDir, remote.credential e remote.baseURL'), 'YAML-only copy is shown');

  // Editing stays staged across tab switches until Save.
  timeZone.props.onChange({ target: { value: 'Europe/Madrid' } });
  tree = harness.rerender();
  assert.ok(textOf(tree).includes('Mudanças não salvas'));
  tabs[0].props.onChange('remote');
  tree = harness.rerender();
  const remoteTabs = findAllByType(tree, primitives.SegmentedTabs)[0];
  assert.equal(remoteTabs.props.value, 'remote');
  let panel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  assert.equal(panel.props.id, 'token-usage-settings-panel-remote');
  assert.equal(panel.props['aria-labelledby'], 'token-usage-settings-tab-remote');

  const remoteInputs = findAllByType(panel, primitives.Input);
  assert.equal(remoteInputs.length, 3);
  assert.deepEqual(
    remoteInputs.map((input) => input.props.id),
    [
      'token-usage-setting-remote-timeout',
      'token-usage-setting-remote-cache',
      'token-usage-setting-cycles-kept',
    ],
  );
  assert.deepEqual(remoteInputs.map((input) => input.props.value), ['8000', '60', '24']);
  const switches = findAllByType(panel, primitives.Switch);
  assert.equal(switches.length, 0, 'independent switches live in their own tab');

  remoteTabs.props.onChange('general');
  tree = harness.rerender();
  panel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  const stagedTimeZone = findAllByType(panel, primitives.Input).find(
    (input) => input.props.id === 'token-usage-setting-time-zone',
  );
  assert.equal(stagedTimeZone.props.value, 'Europe/Madrid', 'switching tabs keeps the draft');

  const saveButton = findFirst(tree, (node) => node.props?.['data-settings-save'] === true);
  assert.equal(saveButton.type, primitives.Button);
  assert.equal(saveButton.props.disabled, false);
  await saveButton.props.onClick();
  tree = harness.rerender();
  assert.equal(form.mutations.length, 1);
  assert.deepEqual(form.mutations[0].ops, [{ op: 'set', path: ['timeZone'], value: 'Europe/Madrid' }]);
  assert.equal(form.mutations[0].revision, 4, 'the save uses the revision read with the draft');
  assert.ok(textOf(tree).includes('Salvo'));

  // Restore drops staged edits and keeps the current Host revision.
  const refreshAfterSave = findAllByType(tree, primitives.Input).find(
    (input) => input.props.id === 'token-usage-setting-refresh-seconds',
  );
  refreshAfterSave.props.onChange({ target: { value: '120' } });
  tree = harness.rerender();
  assert.ok(textOf(tree).includes('Mudanças não salvas'));
  const restoreButton = findFirst(tree, (node) => node.props?.['data-settings-restore'] === true);
  restoreButton.props.onClick();
  tree = harness.rerender();
  const restored = findAllByType(tree, primitives.Input).find(
    (input) => input.props.id === 'token-usage-setting-refresh-seconds',
  );
  assert.equal(restored.props.value, '60');
  assert.equal(form.mutations.length, 1);

  // Invalid numbers block Save and show the localized error.
  restored.props.onChange({ target: { value: '5' } });
  tree = harness.rerender();
  assert.ok(textOf(tree).includes('Confira os valores'));
  const blocked = findFirst(tree, (node) => node.props?.['data-settings-save'] === true);
  assert.equal(blocked.props.disabled, true);
  harness.unmount();
});

test('settings save writes nested remote fields with the current revision', async () => {
  const { exports, harness, primitives } = await loadClient();
  const form = fakeForm();
  const { ctx, registrations } = fakeContext({ active: 'en', configForms: { get: () => form } });
  exports.apply(ctx, {});
  const settings = findRegistration(registrations, 'plugins.bundle.config');
  const t = ctx.locale.bind('token-usage');
  let tree = renderSlot(harness, settings, t, { view: 'page' });
  harness.flushEffects();
  tree = harness.rerender();

  findAllByType(tree, primitives.SegmentedTabs)[0].props.onChange('remote');
  tree = harness.rerender();
  let panel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  const timeout = findAllByType(panel, primitives.Input).find(
    (input) => input.props.id === 'token-usage-setting-remote-timeout',
  );
  timeout.props.onChange({ target: { value: '9000' } });
  tree = harness.rerender();
  findAllByType(tree, primitives.SegmentedTabs)[0].props.onChange('options');
  tree = harness.rerender();
  panel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  const switches = findAllByType(panel, primitives.Switch);
  switches[0].props.onChange(false);
  tree = harness.rerender();
  const save = findFirst(tree, (node) => node.props?.['data-settings-save'] === true);
  await save.props.onClick();
  tree = harness.rerender();

  assert.equal(form.mutations.length, 1);
  assert.deepEqual(form.mutations[0].ops, [
    { op: 'set', path: ['remote', 'enabled'], value: false },
    { op: 'set', path: ['remote', 'timeoutMs'], value: 9000 },
  ]);
  assert.equal(form.mutations[0].revision, 4);
  assert.equal(
    form.getSnapshot().value.remote.credential,
    '',
    'credential stays out of the form and is not overwritten',
  );
  harness.unmount();
});

test('the settings Options tab edits all independent switches', async () => {
  const { exports, harness, primitives, window } = await loadClient();
  const form = fakeForm();
  const { ctx, registrations } = fakeContext({ active: 'en', configForms: { get: () => form } });
  exports.apply(ctx, {});
  const settings = findRegistration(registrations, 'plugins.bundle.config');
  const t = ctx.locale.bind('token-usage');
  let tree = renderSlot(harness, settings, t, { view: 'page' });
  harness.flushEffects();
  tree = harness.rerender();

  findAllByType(tree, primitives.SegmentedTabs)[0].props.onChange('options');
  tree = harness.rerender();
  const panel = findFirst(tree, (node) => node.props?.role === 'tabpanel');
  assert.equal(panel.props.id, 'token-usage-settings-panel-options');
  assert.equal(panel.props['aria-labelledby'], 'token-usage-settings-tab-options');
  assert.ok(textOf(panel).includes('Remote reading'));
  assert.ok(textOf(panel).includes('Visible panels'));

  const switches = findAllByType(panel, primitives.Switch);
  assert.equal(switches.length, 10);
  assert.deepEqual(switches.map((item) => item.props.label), [
    'Read from the provider API',
    'Keep credit history',
    'Quota windows',
    'Period totals',
    'Purchased credit',
    'MOAT membership',
    'Today reconciliation',
    '30-day series',
    'Model table',
    'Cycle history',
  ]);
  assert.ok(switches.every((item) => item.props.checked === true), 'all switches start on');

  switches[7].props.onChange(false);
  tree = harness.rerender();
  const save = findFirst(tree, (node) => node.props?.['data-settings-save'] === true);
  await save.props.onClick();
  tree = harness.rerender();
  assert.equal(form.mutations.length, 1);
  assert.deepEqual(form.mutations[0].ops, [{ op: 'set', path: ['panels', 'daily'], value: false }]);
  assert.equal(form.getSnapshot().value.panels.daily, false);
  assert.ok(window.dispatched.includes('token-usage:config-changed'), 'the panel refresh event is dispatched');
  harness.unmount();
});

test('the panel hides sections from the summary panel flags', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const payload = fixturePayload([fullAccount()]);
  payload.panels = { ...ALL_PANELS, daily: false };
  const tree = renderSlot(harness, panel, t, { initialData: payload });
  assert.deepEqual(panelIdsOf(tree), ['cycles', 'moat', 'models', 'periods', 'purchased', 'windows']);
  assert.equal(walk(tree, (item) => item.props?.['data-day'] !== undefined).length, 0);
  harness.unmount();
});

test('every panel off shows the all-hidden state and keeps the settings gear', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const payload = fixturePayload([fullAccount()]);
  payload.panels = Object.fromEntries(Object.keys(ALL_PANELS).map((id) => [id, false]));
  const tree = renderSlot(harness, panel, t, { initialData: payload });
  assert.equal(panelIdsOf(tree).length, 0);
  assert.ok(textOf(tree).includes('All panels are hidden. Open settings to show them again.'));
  assert.ok(
    findFirst(tree, (item) => item.props?.['data-plugin-settings-shortcut'] === true),
    'the settings gear stays visible when every panel is hidden',
  );
  harness.unmount();
});

test('only the panels allowed by the summary flags render', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const payload = fixturePayload([fullAccount()]);
  payload.panels = { ...Object.fromEntries(Object.keys(ALL_PANELS).map((id) => [id, false])), windows: true };
  const tree = renderSlot(harness, panel, t, { initialData: payload });
  assert.deepEqual(panelIdsOf(tree), ['windows']);
  harness.unmount();
});

test('a configuration change event reloads the panel from the summary', async () => {
  const { exports, harness, window } = await loadClient();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const updated = fixturePayload([fullAccount()]);
  updated.panels = { ...ALL_PANELS, daily: false };
  globalThis.fetch = async () => {
    calls += 1;
    return { ok: true, status: 200, async json() { return updated; } };
  };
  try {
    const { ctx, registrations } = fakeContext({ active: 'en' });
    exports.apply(ctx, {});
    const panel = findRegistration(registrations, 'main');
    const t = ctx.locale.bind('token-usage');
    renderSlot(harness, panel, t, { initialData: fixturePayload([fullAccount()]) });
    harness.flushEffects();
    await new Promise((resolve) => setImmediate(resolve));
    const before = calls;
    window.dispatchEvent({ type: 'token-usage:config-changed' });
    await new Promise((resolve) => setTimeout(resolve, 700));
    assert.ok(calls > before, 'the event triggers a fresh summary read');
    const tree = harness.rerender();
    assert.ok(!panelIdsOf(tree).includes('daily'));
    harness.unmount();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('the MOAT card is exclusive to the Command Code account', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const account = fixtureAccount('opencode-go', 'OpenCode Go');
  account.adapter = 'opencode-go';
  account.moat = {
    membership: { label: 'MOAT', perMonthUsd: 5 },
    estimate: { savedUsd: 1, calls: 1, listUsd: 5, memberUsd: 4, savedShare: 0.2, models: ['m'] },
    applied: 'unavailable',
  };
  const tree = renderSlot(harness, panel, t, { initialData: fixturePayload([account]) });
  const card = findFirst(tree, (node) => node.type?.name === 'MoatCard');
  assert.ok(card);
  assert.equal(card.type(card.props), null, 'a non-Command-Code account gets no MOAT card');
  const commandCode = card.type({
    ...card.props,
    account: { ...account, adapter: 'command-code' },
  });
  assert.equal(commandCode.props['data-panel'], 'moat');
  harness.unmount();
});

function percentAccount(overrides = {}) {
  return {
    id: 'opencode-go',
    displayName: 'OpenCode Go',
    adapter: 'opencode-go',
    quotaUnit: 'percent',
    remoteStatus: 'ok',
    credentialConfigured: true,
    hasUsage: false,
    plan: null,
    period: { start: Date.now() - 86_400_000, end: Date.now() + 2 * 86_400_000 },
    requests: 0,
    windows: [
      { id: 'fiveHour', unit: 'percent', usedPercent: 30, capPercent: 100, resetsAt: Date.now() + 3_600_000, exceeded: false, source: 'provider' },
      { id: 'weekly', unit: 'percent', usedPercent: 100, capPercent: 100, resetsAt: Date.now() + 86_400_000, exceeded: true, source: 'provider' },
      { id: 'monthly', unit: 'percent', usedPercent: 0, capPercent: 100, resetsAt: Date.now() + 172_800_000, exceeded: false, source: 'provider' },
    ],
    credits: null,
    purchased: null,
    cycleTotals: null,
    moat: { membership: null },
    cycles: [],
    periods: {
      today: { usd: 0, usdSource: 'estimate', requests: 0, tokens: { total: 0 }, localUsd: 0 },
      last7: { usd: 0, usdSource: 'estimate', requests: 0, tokens: { total: 0 }, localUsd: 0 },
      cycle: { usd: 0, usdSource: 'estimate', requests: 0, tokens: { total: 0 }, localUsd: 0 },
      all: { usd: 0, usdSource: 'estimate', requests: 0, tokens: { total: 0 }, localUsd: 0 },
    },
    days: [],
    modelsByPeriod: { today: [], last7: [], cycle: [], all: [] },
    reconciliation: null,
    unpricedModels: [],
    notes: [],
    ...overrides,
  };
}

test('a percentage account renders its quota meters without local DSH calls', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const tree = renderSlot(harness, panel, t, { initialData: fixturePayload([percentAccount()]) });

  const meters = walk(tree, (node) => node.props?.['data-quota'] !== undefined);
  assert.equal(meters.length, 3);
  assert.ok(meters.every((node) => node.props['data-unit'] === 'percent'));
  assert.ok(textOf(tree).includes('30%'), 'shows the official percentage');
  assert.ok(textOf(tree).includes('limit reached'), 'marks the limited week');
  assert.ok(textOf(tree).includes('No calls through DSH recorded yet'), 'explains the empty local breakdown');
  assert.equal(meters.some((node) => textOf(node).includes('$')), false, 'no dollar amount in a percentage meter');
  assert.ok(textOf(tree).includes('percentage quota comes from the provider'), 'uses the quota footer');
  assert.ok(!textOf(tree).includes('quota route is internal to its CLI'), 'hides the dollar-route note');
  assert.equal(walk(tree, (node) => node.props?.['data-panel'] === 'models').length, 0);
  harness.unmount();
});

test('local calls add the period and day breakdown below percentage meters', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const day = {
    date: '2026-12-15',
    usd: 0.12,
    requests: 1,
    tokens: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, total: 15 },
    models: [{ model: 'deepseek-v4.1-flash', requests: 1, usd: 0.12, unpriced: 0, tokens: { total: 15 }, providers: ['opencode-go'] }],
  };
  const account = percentAccount({
    requests: 1,
    hasUsage: true,
    days: [day],
    periods: {
      today: { usd: 0, usdSource: 'estimate', requests: 0, tokens: { total: 0 }, localUsd: 0 },
      last7: { usd: 0.12, usdSource: 'estimate', requests: 1, tokens: { total: 15 }, localUsd: 0.12 },
      cycle: { usd: 0.12, usdSource: 'estimate', requests: 1, tokens: { total: 15 }, localUsd: 0.12 },
      all: { usd: 0.12, usdSource: 'estimate', requests: 1, tokens: { total: 15 }, localUsd: 0.12 },
    },
    modelsByPeriod: {
      today: [],
      last7: day.models,
      cycle: day.models,
      all: day.models,
    },
  });
  const tree = renderSlot(harness, panel, t, { initialData: fixturePayload([account]) });
  assert.equal(walk(tree, (node) => node.props?.['data-quota'] !== undefined).length, 3);
  const chart = findFirst(tree, (node) => node.type?.name === 'DayChart');
  assert.ok(chart, 'the day chart is mounted below the meters');
  assert.equal(chart.props.days.length, 1);
  assert.ok(textOf(tree).includes('$0.12'), 'shows the local estimate in dollars');
  assert.ok(textOf(tree).includes('estimate'), 'labels the local estimate');
  harness.unmount();
});

test('hiding only the windows panel on a quota-only account does not claim all panels are hidden', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const payload = fixturePayload([percentAccount()]);
  payload.panels = { ...ALL_PANELS, windows: false };
  const tree = renderSlot(harness, panel, t, { initialData: payload });
  const text = textOf(tree);
  assert.ok(!text.includes('All panels are hidden'), 'the other switches are still on');
  assert.ok(text.includes('No visible panel has data for this account.'));
  assert.equal(walk(tree, (node) => node.props?.['data-panel'] !== undefined).length, 0);
  harness.unmount();
});

test('visible panels with no data show the no-data state instead of an empty body', async () => {
  const { exports, harness } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'en' });
  exports.apply(ctx, {});
  const panel = findRegistration(registrations, 'main');
  const t = ctx.locale.bind('token-usage');
  const account = fixtureAccount('command-code', 'Command Code');
  account.purchased = null;
  account.moat = null;
  account.cycles = [];
  const payload = fixturePayload([account]);
  payload.panels = { ...Object.fromEntries(Object.keys(ALL_PANELS).map((id) => [id, false])), purchased: true };
  const tree = renderSlot(harness, panel, t, { initialData: payload });
  assert.ok(textOf(tree).includes('No visible panel has data for this account.'));
  assert.ok(!textOf(tree).includes('All panels are hidden'));
  harness.unmount();
});

test('the today reconciliation line is a panel with its own switch', async () => {
  const first = await loadClient();
  const firstContext = fakeContext({ active: 'en' });
  first.exports.apply(firstContext.ctx, {});
  const firstPanel = findRegistration(firstContext.registrations, 'main');
  const firstT = firstContext.ctx.locale.bind('token-usage');
  const account = fixtureAccount('command-code', 'Command Code');
  account.reconciliation = { date: '2026-12-15', providerUsd: 4, localUsd: 3 };
  const visiblePayload = fixturePayload([account]);
  visiblePayload.panels = { ...ALL_PANELS };
  let tree = renderSlot(first.harness, firstPanel, firstT, { initialData: visiblePayload });
  assert.ok(panelIdsOf(tree).includes('reconciliation'));
  assert.ok(textOf(tree).includes('Today: provider'));
  first.harness.unmount();

  const second = await loadClient();
  const secondContext = fakeContext({ active: 'en' });
  second.exports.apply(secondContext.ctx, {});
  const secondPanel = findRegistration(secondContext.registrations, 'main');
  const secondT = secondContext.ctx.locale.bind('token-usage');
  const hiddenPayload = fixturePayload([account]);
  hiddenPayload.panels = { ...ALL_PANELS, reconciliation: false };
  tree = renderSlot(second.harness, secondPanel, secondT, { initialData: hiddenPayload });
  assert.equal(panelIdsOf(tree).includes('reconciliation'), false);
  assert.ok(!textOf(tree).includes('Today: provider'));
  second.harness.unmount();

  const third = await loadClient();
  const thirdContext = fakeContext({ active: 'en' });
  third.exports.apply(thirdContext.ctx, {});
  const thirdPanel = findRegistration(thirdContext.registrations, 'main');
  const thirdT = thirdContext.ctx.locale.bind('token-usage');
  const emptyAccount = fixtureAccount('command-code', 'Command Code');
  const emptyPayload = fixturePayload([emptyAccount]);
  emptyPayload.panels = { ...Object.fromEntries(Object.keys(ALL_PANELS).map((id) => [id, false])), reconciliation: true };
  tree = renderSlot(third.harness, thirdPanel, thirdT, { initialData: emptyPayload });
  assert.ok(textOf(tree).includes('No visible panel has data for this account.'));
  third.harness.unmount();
});

test('the settings page shows localized unavailable and read-only states', async () => {
  const { exports, harness, primitives } = await loadClient();
  const { ctx, registrations } = fakeContext({ active: 'pt' });
  exports.apply(ctx, {});
  const settings = findRegistration(registrations, 'plugins.bundle.config');
  const t = ctx.locale.bind('token-usage');
  let tree = renderSlot(harness, settings, t, { view: 'page' });
  tree = harness.rerender();
  assert.equal(tree.props['data-plugin-settings'], true);
  assert.ok(textOf(tree).includes('As configurações estão indisponíveis'));
  assert.equal(findAllByType(tree, primitives.SegmentedTabs).length, 0);

  const { exports: exports2, harness: harness2 } = await loadClient();
  const readOnlyForm = fakeForm(settingsSnapshot({ writable: false }));
  const second = fakeContext({ active: 'en', configForms: { get: () => readOnlyForm } });
  exports2.apply(second.ctx, {});
  const settings2 = findRegistration(second.registrations, 'plugins.bundle.config');
  const t2 = second.ctx.locale.bind('token-usage');
  harness2.render(settings2.component, { ...settings2.options.inject(), t: t2, view: 'page' });
  harness2.flushEffects();
  const readOnlyTree = harness2.rerender();
  assert.ok(textOf(readOnlyTree).includes('The Host configuration is read-only.'));
  const disabledInputs = findAllByType(readOnlyTree, primitives.Input);
  assert.ok(disabledInputs.every((input) => input.props.disabled === true));
  const disabledSave = findFirst(readOnlyTree, (node) => node.props?.['data-settings-save'] === true);
  assert.equal(disabledSave.props.disabled, true);
  harness2.unmount();
  harness.unmount();
});
