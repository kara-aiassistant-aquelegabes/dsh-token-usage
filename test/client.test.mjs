import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

/**
 * Minimal React stand-in.
 *
 * The plugin is a plain-JS client module; the browser supplies the real React
 * from its module table. This stub proves the module registers itself, that
 * `apply` installs the two slots, and that the components execute without
 * touching browser-only APIs at import time. It is not a rendering test.
 */
const React = {
  Fragment: Symbol('react.fragment'),
  createElement(type, props, ...children) {
    return { type, props: { ...(props ?? {}), children: children.length === 0 ? undefined : children } };
  },
  useState(initial) {
    return [typeof initial === 'function' ? initial() : initial, () => {}];
  },
  useEffect() {},
  useMemo(factory) {
    return factory();
  },
  useCallback(fn) {
    return fn;
  },
  useRef(value) {
    return { current: value };
  },
};

async function loadClient() {
  let captured = null;
  globalThis.window = {
    __ModuleLoader__: {
      load(definition) {
        captured = definition;
      },
    },
  };
  await import(`${pathToFileURL(new URL('../client.js', import.meta.url).pathname).href}?test=${Date.now()}`);
  assert.ok(captured !== null, 'the module registered itself with the loader');
  assert.equal(captured.id, '@kara/dsh-token-usage');
  const exports = captured.factory((specifier) => {
    if (specifier === 'react') return React;
    throw new Error(`unexpected require: ${specifier}`);
  });
  assert.deepEqual(exports.inject, ['slots', 'locale']);
  return exports;
}

function fakeContext() {
  const registrations = [];
  const ctx = {
    locale: {
      register: () => () => {},
      bind: () => (key) => key,
      getLocale: () => ({ active: 'pt-BR' }),
    },
    effect: (callback) => callback(),
    slots: {
      inject: (key, callback) => callback(),
      register: (options, component) => {
        registrations.push({ options, component });
        return () => {};
      },
    },
  };
  return { ctx, registrations };
}

test('the client registers the sidebar entry and the main panel', async () => {
  const { apply } = await loadClient();
  const { ctx, registrations } = fakeContext();
  apply(ctx, { refreshSeconds: 60 });

  assert.equal(registrations.length, 2);
  const panel = registrations.find((item) => item.options.name === 'main');
  const icon = registrations.find((item) => item.options.name === 'sidebar.panellist');
  assert.ok(panel !== undefined);
  assert.ok(icon !== undefined);
  assert.equal(panel.options.key, 'token-usage');
  assert.equal(icon.options.name, 'sidebar.panellist');
  assert.equal(icon.options.id, 'token-usage');
  assert.equal(icon.options.order, 20);
  assert.equal(typeof icon.options.label, 'function');
  assert.equal(icon.options.label(), 'panel');

  const iconTree = icon.component({ size: 18, active: true });
  assert.equal(iconTree.type, 'svg');
  assert.equal(iconTree.props.width, 18);
});

test('the panel component runs its hooks and returns the loading shell', async () => {
  const { apply } = await loadClient();
  const { ctx, registrations } = fakeContext();
  apply(ctx, { refreshSeconds: 60 });
  const panel = registrations.find((item) => item.options.name === 'main');
  const props = panel.options.inject();
  const tree = panel.component(props);
  assert.equal(tree.type, 'section');
  assert.equal(tree.props['data-token-usage-panel'], true);
});
