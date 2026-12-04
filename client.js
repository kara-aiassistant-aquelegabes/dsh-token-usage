/**
 * Token usage panel.
 *
 * One global sidebar entry and one central page. The page reads a single
 * same-origin JSON route served by this bundle's Host half; it never sees the
 * provider credential and never computes usage from the transcript.
 *
 * The rendering uses the host theme tokens only, so light and dark follow the
 * shell. No Harness Client package is imported: React comes from the browser
 * module table and every control is local.
 *
 * @module @kara/dsh-token-usage/client
 */
window.__ModuleLoader__.load({
  id: '@kara/dsh-token-usage',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'token-usage';
    const PANEL_ID = 'token-usage';
    const ROUTE = '/token-usage/summary';

    const en = {
      panel: 'Usage',
      title: 'Usage and spend',
      subtitle: 'Tokens measured by the harness, provider quota when the provider exposes it.',
      refresh: 'Refresh',
      updated: 'updated {value} ago',
      indexing: 'indexing {done} of {total} sessions',
      plan: 'Plan',
      cycle: 'cycle {start} to {end}',
      fiveHour: '5-hour window',
      weekly: 'Week',
      monthly: 'Cycle',
      of: 'of',
      resetsIn: 'resets in {value}',
      resetsSoon: 'waiting for the next request',
      noCap: 'no cap configured',
      provider: 'provider',
      estimate: 'estimate',
      stale: 'provider (stale)',
      local: 'local only',
      today: 'Today',
      last7: 'Last 7 days',
      all: 'All time',
      requests: 'requests',
      tokens: 'tokens',
      input: 'Input',
      output: 'Output',
      cache: 'Cache read',
      cost: 'Cost',
      calls: 'Calls',
      share: 'Share',
      model: 'Model',
      period: 'Period',
      daySeries: 'Last 30 days',
      daySeriesHint: 'Local estimate per day. The meters above are the provider numbers.',
      noUsage: 'No usage recorded yet. Use a model and come back.',
      noModels: 'No usage in this period.',
      errorTitle: 'Could not read usage',
      errorRetry: 'Try again',
      unreachable: 'The Host did not answer.',
      reconciliation: 'Today: provider {provider}, local estimate {local}',
      unpriced: 'Without a price',
      footerProvider:
        'Quota and spend come from the provider account API used by its own CLI. The per-model breakdown is a local estimate from exact token counts.',
      footerLocal:
        'The provider reading is off or unavailable. Everything below is a local estimate from exact token counts.',
      footerAlpha:
        'The provider quota route is internal to its CLI and may change without notice.',
      privacy: 'Aggregated numbers only. No prompt, title, or file path leaves the Host.',
      statusOk: 'provider data',
      statusStale: 'stale provider data',
      statusError: 'local estimate',
      statusDisabled: 'local only',
      scanning: 'Reading session logs',
      errors: '{value} sessions could not be read',
      credits: 'Credits left',
      purchased: 'purchased',
      free: 'free',
      unknownModel: 'unpriced model',
    };

    const ptBR = {
      panel: 'Consumo',
      title: 'Uso e consumo',
      subtitle: 'Tokens medidos pelo harness, cota do provedor quando ele expõe isso.',
      refresh: 'Atualizar',
      updated: 'atualizado há {value}',
      indexing: 'indexando {done} de {total} sessões',
      plan: 'Plano',
      cycle: 'ciclo {start} a {end}',
      fiveHour: 'Janela de 5 h',
      weekly: 'Semana',
      monthly: 'Ciclo',
      of: 'de',
      resetsIn: 'reinicia em {value}',
      resetsSoon: 'aguardando o próximo pedido',
      noCap: 'sem teto configurado',
      provider: 'provedor',
      estimate: 'estimativa',
      stale: 'provedor (desatualizado)',
      local: 'só local',
      today: 'Hoje',
      last7: 'Últimos 7 dias',
      all: 'Tudo',
      requests: 'chamadas',
      tokens: 'tokens',
      input: 'Entrada',
      output: 'Saída',
      cache: 'Cache lido',
      cost: 'Custo',
      calls: 'Chamadas',
      share: 'Fatia',
      model: 'Modelo',
      period: 'Período',
      daySeries: 'Últimos 30 dias',
      daySeriesHint: 'Estimativa local por dia. Os medidores acima são os números do provedor.',
      noUsage: 'Nenhum uso registrado ainda. Use um modelo e volte.',
      noModels: 'Sem uso neste período.',
      errorTitle: 'Não foi possível ler o consumo',
      errorRetry: 'Tentar de novo',
      unreachable: 'O Host não respondeu.',
      reconciliation: 'Hoje: provedor {provider}, estimativa local {local}',
      unpriced: 'Sem preço',
      footerProvider:
        'Cota e gasto vêm da API da conta que o próprio CLI do provedor usa. A quebra por modelo é estimativa local a partir dos tokens exatos.',
      footerLocal:
        'A leitura oficial está desligada ou indisponível. Tudo abaixo é estimativa local a partir dos tokens exatos.',
      footerAlpha:
        'A rota de cota do provedor é interna ao CLI dele e pode mudar sem aviso.',
      privacy: 'Só números agregados. Nenhum prompt, título ou caminho de arquivo sai do Host.',
      statusOk: 'dados do provedor',
      statusStale: 'dados do provedor desatualizados',
      statusError: 'estimativa local',
      statusDisabled: 'só local',
      scanning: 'Lendo os logs de sessão',
      errors: '{value} sessões não puderam ser lidas',
      credits: 'Crédito restante',
      purchased: 'comprado',
      free: 'grátis',
      unknownModel: 'modelo sem preço',
    };

    const styles = {
      page: {
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        background: 'var(--dsw-alias-bg-base)',
        color: 'var(--dsw-alias-label-primary)',
      },
      header: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: 12,
        padding: '18px clamp(14px, 4vw, 28px) 14px',
        borderBottom: '1px solid var(--dsw-alias-border-l1)',
        flex: 'none',
      },
      heading: { margin: 0, fontSize: 'clamp(18px, 2.4vw, 20px)', lineHeight: 1.28, fontWeight: 600, overflowWrap: 'anywhere' },
      sub: { margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)', maxWidth: '78ch' },
      headerRight: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flex: '0 1 auto', flexWrap: 'wrap', justifyContent: 'flex-end' },
      body: { flex: 1, minHeight: 0, overflow: 'auto', padding: '16px clamp(14px, 4vw, 28px) 40px' },
      stack: { maxWidth: 1080, margin: '0 auto', display: 'grid', gap: 18 },
      grid3: { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))' },
      grid4: { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' },
      card: {
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 10,
        background: 'var(--dsw-alias-bg-layer-1)',
        padding: '14px 16px',
        minWidth: 0,
      },
      cardLabel: { fontSize: 12, lineHeight: 1.4, color: 'var(--dsw-alias-label-secondary)' },
      money: { marginTop: 6, fontSize: 21, lineHeight: 1.25, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      moneySmall: { fontSize: 12.5, fontWeight: 400, color: 'var(--dsw-alias-label-secondary)' },
      bar: { marginTop: 10, height: 7, borderRadius: 999, background: 'var(--dsw-alias-bg-layer-2)', overflow: 'hidden' },
      barFill: { height: '100%', borderRadius: 999, background: 'var(--dsw-alias-brand-primary)' },
      meta: {
        marginTop: 8,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: 10,
        rowGap: 4,
        fontSize: 11.5,
        color: 'var(--dsw-alias-label-secondary)',
      },
      section: { display: 'grid', gap: 10 },
      sectionHead: { display: 'flex', alignItems: 'baseline', gap: 10 },
      sectionTitle: { margin: 0, fontSize: 14, fontWeight: 600 },
      sectionHint: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' },
      tabs: { display: 'flex', gap: 4, marginLeft: 'auto', flexWrap: 'wrap' },
      tab: {
        font: 'inherit',
        fontSize: 12,
        lineHeight: '26px',
        padding: '0 10px',
        borderRadius: 7,
        border: '1px solid transparent',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        cursor: 'pointer',
      },
      tabActive: {
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-alias-bg-layer-2)',
        borderColor: 'var(--dsw-alias-border-l1)',
      },
      button: {
        font: 'inherit',
        fontSize: 12.5,
        lineHeight: '28px',
        padding: '0 12px',
        borderRadius: 8,
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'transparent',
        color: 'var(--dsw-alias-label-primary)',
        cursor: 'pointer',
      },
      pill: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 11,
        lineHeight: '20px',
        padding: '0 8px',
        borderRadius: 999,
        border: '1px solid var(--dsw-alias-border-l1)',
        color: 'var(--dsw-alias-label-secondary)',
        whiteSpace: 'nowrap',
      },
      dot: { width: 6, height: 6, borderRadius: 999, background: 'var(--dsw-alias-state-success-primary)' },
      table: { width: '100%', minWidth: 560, borderCollapse: 'collapse', fontSize: 12.5 },
      tableWrap: { overflowX: 'auto', margin: '0 -2px' },
      listCard: {
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 10,
        background: 'var(--dsw-alias-bg-layer-1)',
        padding: '10px 12px',
        minWidth: 0,
      },
      listHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
      listMeta: { marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' },
      th: {
        textAlign: 'right',
        fontWeight: 500,
        color: 'var(--dsw-alias-label-secondary)',
        padding: '0 8px 8px',
        borderBottom: '1px solid var(--dsw-alias-border-l1)',
        whiteSpace: 'nowrap',
      },
      thLeft: { textAlign: 'left' },
      td: {
        padding: '9px 8px',
        borderBottom: '1px solid var(--dsw-alias-border-l1)',
        textAlign: 'right',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
      },
      tdLeft: { textAlign: 'left', whiteSpace: 'normal', wordBreak: 'break-word' },
      mono: { fontFamily: 'var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)', fontSize: 12 },
      note: { margin: 0, fontSize: 11.5, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      error: {
        border: '1px solid var(--dsw-alias-state-error-primary)',
        borderRadius: 10,
        padding: '12px 14px',
        color: 'var(--dsw-alias-state-error-primary)',
        background: 'color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)',
        fontSize: 13,
      },
      empty: {
        border: '1px dashed var(--dsw-alias-border-l2)',
        borderRadius: 10,
        padding: '30px 20px',
        textAlign: 'center',
        color: 'var(--dsw-alias-label-secondary)',
        fontSize: 13,
      },
      chart: { width: '100%', height: 'auto', display: 'block' },
    };

    function PanelIcon(props) {
      const size = typeof props?.size === 'number' ? props.size : 18;
      const active = props?.active === true;
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          'aria-hidden': true,
          style: { display: 'block', opacity: active ? 1 : 0.75 },
        },
        h('path', {
          d: 'M4 19V11M9.5 19V5M15 19v-6M20.5 19V8',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M3 21h18',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          opacity: 0.5,
        }),
      );
    }

    /**
     * Track one media query without a stylesheet.
     *
     * The panel is rendered inside the Harness shadowless page and only inline
     * styles are safe, so the narrow layout is selected in JavaScript instead
     * of by a media query in CSS.
     *
     * @param {string} query
     */
    function useMediaQuery(query) {
      const [matches, setMatches] = React.useState(() => {
        try {
          return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia(query).matches
            : false;
        } catch {
          return false;
        }
      });
      React.useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
        const list = window.matchMedia(query);
        const onChange = () => setMatches(list.matches);
        list.addEventListener?.('change', onChange);
        return () => list.removeEventListener?.('change', onChange);
      }, [query]);
      return matches;
    }

    function Panel(props) {
      const t = props.t;
      const locale = typeof props.locale === 'string' && props.locale.length > 0 ? props.locale : 'pt-BR';
      const refreshSeconds = Number(props.refreshSeconds) > 0 ? Number(props.refreshSeconds) : 60;
      const [data, setData] = React.useState(null);
      const [error, setError] = React.useState(null);
      const [loading, setLoading] = React.useState(true);
      const [period, setPeriod] = React.useState('cycle');
      const [tick, setTick] = React.useState(0);
      const narrow = useMediaQuery('(max-width: 700px)');

      const load = React.useCallback(
        async (signal) => {
          try {
            const response = await fetch(ROUTE, {
              method: 'GET',
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
              signal,
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const payload = await response.json();
            setData(payload);
            setError(null);
          } catch (failure) {
            if (failure?.name === 'AbortError') return;
            setError(failure?.message ?? String(failure));
          } finally {
            setLoading(false);
          }
        },
        [],
      );

      React.useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        const timer = setInterval(() => load(controller.signal), refreshSeconds * 1000);
        const onVisible = () => {
          if (document.visibilityState === 'visible') load(controller.signal);
        };
        document.addEventListener('visibilitychange', onVisible);
        const clock = setInterval(() => setTick((value) => value + 1), 30_000);
        return () => {
          controller.abort();
          clearInterval(timer);
          clearInterval(clock);
          document.removeEventListener('visibilitychange', onVisible);
        };
      }, [load, refreshSeconds]);

      const scanning = data?.scan?.state === 'running';
      React.useEffect(() => {
        if (!scanning) return undefined;
        const controller = new AbortController();
        const timer = setInterval(() => load(controller.signal), 3000);
        return () => {
          controller.abort();
          clearInterval(timer);
        };
      }, [scanning, load]);

      const account = data?.accounts?.[0] ?? null;
      const status = data?.remote?.status ?? 'error';

      if (data === null) {
        return h(
          'section',
          { style: styles.page, 'aria-label': t('title'), 'data-token-usage-panel': true },
          h('div', { style: { ...styles.body, display: 'grid', placeItems: 'center' } }, h('p', { style: styles.note }, loading ? t('title') + '…' : t('errorTitle'))),
        );
      }

      const numberLocale = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
      const usd = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
      const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });

      const money = (value) => (typeof value === 'number' && Number.isFinite(value) ? usd.format(value) : '—');
      const tokens = (value) => (typeof value === 'number' && Number.isFinite(value) ? compact.format(value) : '—');
      const exactTokens = (value) => (typeof value === 'number' && Number.isFinite(value) ? numberLocale.format(value) : '—');
      const percent = (value) => `${Math.round((value ?? 0) * 100)}%`;

      const ago = data.remote?.fetchedAt ? Date.now() - data.remote.fetchedAt : null;
      const duration = (ms) => {
        if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return '0m';
        const minutes = Math.floor(ms / 60_000);
        const days = Math.floor(minutes / 1440);
        const hours = Math.floor((minutes % 1440) / 60);
        if (days > 0) return `${days}d ${hours}h`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        return `${minutes}m`;
      };
      const day = (value) => {
        if (typeof value !== 'string' || value.length < 10) return '—';
        const [year, month, date] = value.slice(0, 10).split('-');
        return `${date}/${month}`;
      };
      const stamp = (value) => {
        const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Date.parse(value) : NaN;
        if (!Number.isFinite(parsed)) return '—';
        return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(parsed);
      };

      const statusLabel =
        status === 'ok' ? t('statusOk') : status === 'stale' ? t('statusStale') : status === 'disabled' ? t('statusDisabled') : t('statusError');
      const statusDotColor =
        status === 'ok'
          ? 'var(--dsw-alias-state-success-primary)'
          : status === 'stale'
            ? 'var(--dsw-alias-state-warn-primary)'
            : status === 'disabled'
              ? 'var(--dsw-alias-state-idle-primary)'
              : 'var(--dsw-alias-state-error-primary)';

      const periodTabs = ['today', 'last7', 'cycle', 'all'];
      const periodLabel = (id) => (id === 'today' ? t('today') : id === 'last7' ? t('last7') : id === 'cycle' ? t('monthly') : t('all'));
      const periods = account?.periods ?? null;
      const models = account?.modelsByPeriod?.[period] ?? [];
      const maxBar = Math.max(0, ...(account?.days ?? []).map((item) => item.usd ?? 0));
      const periodsCards = periods
        ? [
            { id: 'today', label: t('today'), value: periods.today },
            { id: 'last7', label: t('last7'), value: periods.last7 },
            { id: 'cycle', label: t('monthly'), value: periods.cycle },
            { id: 'all', label: t('all'), value: periods.all },
          ]
        : [];

      const titleBlock = h(
        'div',
        {
          style: {
            minWidth: 0,
            overflow: 'hidden',
            ...(narrow ? { width: '100%', flex: 'none' } : { flex: '1 1 auto' }),
          },
        },
        h('h1', { style: styles.heading }, t('title')),
        h(
          'p',
          { style: styles.sub },
          account
            ? [
                account.displayName,
                account.plan ? `${t('plan')} ${account.plan}` : null,
                data.remote?.status !== 'disabled'
                  ? t('cycle', { start: stamp(account.period?.start), end: stamp(account.period?.end) })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')
            : t('subtitle'),
        ),
      );
      const rightGroup = h(
        'div',
        {
          style: {
            ...styles.headerRight,
            ...(narrow
              ? { width: '100%', flex: 'none', marginLeft: 0, justifyContent: 'space-between' }
              : { flex: '0 1 auto', marginLeft: 'auto', justifyContent: 'flex-end' }),
          },
        },
        h(
          'span',
          { style: { ...styles.pill, color: 'var(--dsw-alias-label-secondary)' }, title: data.remote?.errors ? JSON.stringify(data.remote.errors) : '' },
          h('span', { style: { ...styles.dot, background: statusDotColor } }),
          statusLabel,
        ),
        h('span', { style: styles.note }, data.remote?.fetchedAt ? t('updated', { value: duration(ago) }) : t('statusDisabled')),
        h(
          'button',
          {
            type: 'button',
            style: styles.button,
            onClick: () => {
              setLoading(true);
              load();
            },
          },
          t('refresh'),
        ),
      );

      return h(
        'section',
        { style: styles.page, 'aria-label': t('title'), 'data-token-usage-panel': true },
        h(
          'header',
          {
            style: {
              ...styles.header,
              flexDirection: narrow ? 'column' : 'row',
              alignItems: narrow ? 'stretch' : 'flex-start',
            },
          },
          titleBlock,
          rightGroup,
        ),
        h(
          'div',
          { style: styles.body },
          h(
            'div',
            { style: styles.stack },
            error !== null ? h('div', { style: styles.error }, `${t('errorTitle')}: ${error}`) : null,
            scanning
              ? h('p', { style: styles.note }, `${t('scanning')}: ${t('indexing', { done: data.scan.done, total: data.scan.total })}`)
              : null,
            account === null || account.requests === 0
              ? h('div', { style: styles.empty }, t('noUsage'))
              : h(
                  React.Fragment,
                  null,
                  h(
                    'div',
                    { style: styles.grid3 },
                    (account.windows ?? []).map((window) => {
                      const ratio = window.capUsd > 0 ? Math.min(1, window.usedUsd / window.capUsd) : 0;
                      const color =
                        ratio >= 0.9
                          ? 'var(--dsw-alias-state-error-primary)'
                          : ratio >= 0.7
                            ? 'var(--dsw-alias-state-warn-primary)'
                            : 'var(--dsw-alias-brand-primary)';
                      const remaining = window.resetsAt ? window.resetsAt - Date.now() : null;
                      const label = window.id === 'fiveHour' ? t('fiveHour') : window.id === 'weekly' ? t('weekly') : t('monthly');
                      return h(
                        'div',
                        { key: window.id, style: styles.card },
                        h(
                          'div',
                          { style: { display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' } },
                          h('span', { style: styles.cardLabel }, label),
                          h(
                            'span',
                            { style: { ...styles.pill, fontSize: 10.5 }, title: window.source === 'provider' ? t('provider') : t('estimate') },
                            window.source === 'provider' ? t('provider') : t('estimate'),
                          ),
                        ),
                        h(
                          'div',
                          { style: styles.money },
                          money(window.usedUsd),
                          window.capUsd > 0 ? h('span', { style: styles.moneySmall }, ` ${t('of')} ${money(window.capUsd)}`) : h('span', { style: styles.moneySmall }, ` · ${t('noCap')}`),
                        ),
                        h(
                          'div',
                          { style: styles.bar, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(ratio * 100) },
                          h('div', { style: { ...styles.barFill, width: `${Math.round(ratio * 100)}%`, background: color } }),
                        ),
                        h(
                          'div',
                          { style: styles.meta },
                          h('span', null, window.capUsd > 0 ? percent(ratio) : '—'),
                          window.id === 'monthly' && account.credits !== null
                            ? h('span', null, `${t('credits')}: ${money(account.credits.monthlyRemaining)}`)
                            : null,
                          h(
                            'span',
                            null,
                            remaining === null || remaining <= 0 ? t('resetsSoon') : t('resetsIn', { value: duration(remaining) }),
                          ),
                        ),
                      );
                    }),
                  ),
                  h(
                    'div',
                    { style: styles.grid4 },
                    periodsCards.map((item) =>
                      h(
                        'div',
                        { key: item.id, style: styles.card },
                        h('div', { style: styles.cardLabel }, item.label),
                        h(
                          'div',
                          { style: styles.money },
                          money(item.value.usd),
                          item.value.usdSource === 'estimate' && data.remote?.status === 'ok'
                            ? h('span', { style: { ...styles.pill, marginLeft: 6, fontSize: 10 } }, t('estimate'))
                            : null,
                        ),
                        h(
                          'div',
                          { style: styles.meta },
                          h('span', null, `${numberLocale.format(item.value.requests)} ${t('requests')}`),
                          h('span', { title: exactTokens(item.value.tokens.total) }, `${tokens(item.value.tokens.total)} ${t('tokens')}`),
                        ),
                      ),
                    ),
                  ),
                  data.reconciliation
                    ? h(
                        'p',
                        { style: styles.note },
                        t('reconciliation', {
                          provider: money(data.reconciliation.providerUsd),
                          local: money(data.reconciliation.localUsd),
                        }),
                      )
                    : null,
                  h(
                    'div',
                    { style: styles.section },
                    h(
                      'div',
                      {
                        style: {
                          ...styles.sectionHead,
                          flexDirection: narrow ? 'column' : 'row',
                          alignItems: narrow ? 'flex-start' : 'baseline',
                          gap: narrow ? 2 : 10,
                        },
                      },
                      h('h2', { style: styles.sectionTitle }, t('daySeries')),
                      h('span', { style: styles.sectionHint }, t('daySeriesHint')),
                    ),
                    h(DayChart, { days: account.days ?? [], max: maxBar, locale, money, tokens, day, narrow }),
                  ),
                  h(
                    'div',
                    { style: styles.section },
                    h(
                      'div',
                      {
                        style: {
                          ...styles.sectionHead,
                          flexDirection: narrow ? 'column' : 'row',
                          alignItems: narrow ? 'flex-start' : 'baseline',
                          gap: narrow ? 6 : 10,
                        },
                      },
                      h('h2', { style: styles.sectionTitle }, t('period')),
                      h(
                        'div',
                        {
                          style: {
                            ...styles.tabs,
                            marginLeft: narrow ? 0 : 'auto',
                            width: narrow ? '100%' : 'auto',
                            justifyContent: narrow ? 'flex-start' : 'flex-end',
                          },
                          role: 'tablist',
                        },
                        periodTabs.map((id) =>
                          h(
                            'button',
                            {
                              key: id,
                              type: 'button',
                              role: 'tab',
                              'aria-selected': period === id,
                              style: period === id ? { ...styles.tab, ...styles.tabActive } : styles.tab,
                              onClick: () => setPeriod(id),
                            },
                            periodLabel(id),
                          ),
                        ),
                      ),
                    ),
                    models.length === 0
                      ? h('p', { style: styles.note }, t('noModels'))
                      : h(ModelTable, { models, total: periods?.[period]?.localUsd ?? 0, t, money, tokens, exactTokens, locale, narrow }),
                  ),
                ),
            h(
              'div',
              { style: { display: 'grid', gap: 6, marginTop: 4 } },
              (data.notes ?? []).map((note, index) => h('p', { key: index, style: styles.note }, note)),
              h('p', { style: styles.note }, data.remote?.status === 'ok' || data.remote?.status === 'stale' ? t('footerProvider') : t('footerLocal')),
              h('p', { style: styles.note }, t('footerAlpha')),
              h('p', { style: styles.note }, t('privacy')),
            ),
          ),
        ),
      );
    }

    function DayChart(props) {
      const { days, max, money, tokens, day, narrow } = props;
      if (days.length === 0) return null;
      const todayKey = days[days.length - 1]?.date;
      const height = narrow ? 110 : 140;
      const last = days.length - 1;
      const labels = [...new Set([0, Math.round(last / 3), Math.round((last * 2) / 3), last])];
      return h(
        'div',
        { style: { display: 'grid', gap: 4 } },
        h(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'flex-end',
              gap: 3,
              height,
              paddingTop: 4,
              borderBottom: '1px solid var(--dsw-alias-border-l1)',
            },
            role: 'img',
            'aria-label': 'daily usage',
          },
          days.map((item) => {
            const pct = max > 0 ? Math.max(item.usd > 0 ? 2 : 0, Math.round((item.usd / max) * 100)) : 0;
            return h(
              'div',
              {
                key: item.date,
                title: `${item.date}: ${money(item.usd)} · ${tokens(item.tokens.total)} tokens`,
                style: { flex: '1 1 0', minWidth: 0, height: '100%', display: 'flex', alignItems: 'flex-end' },
              },
              h('div', {
                style: {
                  width: '100%',
                  height: `${pct}%`,
                  minHeight: item.usd > 0 ? 2 : 0,
                  borderRadius: '2px 2px 0 0',
                  background:
                    item.date === todayKey
                      ? 'var(--dsw-alias-brand-primary)'
                      : 'color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent)',
                },
              }),
            );
          }),
        ),
        h(
          'div',
          {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10,
              lineHeight: 1.3,
              color: 'var(--dsw-alias-label-secondary)',
            },
          },
          labels.map((index) => h('span', { key: index }, day(days[index].date))),
        ),
      );
    }

    function ModelTable(props) {
      const { models, total, t, money, tokens, exactTokens, narrow } = props;
      const sum = total > 0 ? total : models.reduce((acc, item) => acc + (item.usd ?? 0), 0);
      const requests = new Intl.NumberFormat(props.locale ?? 'pt-BR');
      const share = (item) => (sum > 0 && item.usd !== null ? Math.min(100, Math.round((item.usd / sum) * 100)) : 0);

      if (narrow) {
        return h(
          'div',
          { style: { display: 'grid', gap: 8 } },
          models.map((item) =>
            h(
              'div',
              { key: item.model, style: styles.listCard },
              h(
                'div',
                { style: styles.listHead },
                h(
                  'span',
                  { style: styles.mono },
                  item.model,
                  item.usd === null ? h('span', { style: { ...styles.pill, marginLeft: 6, fontSize: 10 } }, t('unpriced')) : null,
                ),
                h('span', { style: { fontVariantNumeric: 'tabular-nums', flex: 'none' } }, money(item.usd)),
              ),
              h(
                'div',
                { style: styles.listMeta },
                h('span', null, `${requests.format(item.requests)} ${t('calls')}`),
                h('span', { title: exactTokens(item.tokens.input) }, `${t('input')} ${tokens(item.tokens.input)}`),
                h('span', { title: exactTokens(item.tokens.cacheRead) }, `${t('cache')} ${tokens(item.tokens.cacheRead)}`),
                h('span', { title: exactTokens(item.tokens.output) }, `${t('output')} ${tokens(item.tokens.output)}`),
              ),
              h('div', { style: { ...styles.bar, marginTop: 8 } }, h('div', { style: { ...styles.barFill, width: `${share(item)}%` } })),
            ),
          ),
        );
      }

      return h(
        'div',
        { style: styles.tableWrap },
        h(
          'table',
          { style: styles.table },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { style: { ...styles.th, ...styles.thLeft } }, t('model')),
              h('th', { style: styles.th }, t('calls')),
              h('th', { style: styles.th }, t('input')),
              h('th', { style: styles.th }, t('cache')),
              h('th', { style: styles.th }, t('output')),
              h('th', { style: styles.th }, t('cost')),
              h('th', { style: { ...styles.th, width: '18%' } }, t('share')),
            ),
          ),
          h(
            'tbody',
            null,
            models.map((item) =>
              h(
                'tr',
                { key: item.model },
                h(
                  'td',
                  { style: { ...styles.td, ...styles.tdLeft } },
                  h('span', { style: styles.mono }, item.model),
                  item.usd === null ? h('span', { style: { ...styles.pill, marginLeft: 6, fontSize: 10 } }, t('unpriced')) : null,
                ),
                h('td', { style: styles.td }, requests.format(item.requests)),
                h('td', { style: styles.td, title: exactTokens(item.tokens.input) }, tokens(item.tokens.input)),
                h('td', { style: styles.td, title: exactTokens(item.tokens.cacheRead) }, tokens(item.tokens.cacheRead)),
                h('td', { style: styles.td, title: exactTokens(item.tokens.output) }, tokens(item.tokens.output)),
                h('td', { style: styles.td }, money(item.usd)),
                h(
                  'td',
                  { style: styles.td },
                  h('div', { style: { ...styles.bar, marginTop: 0 } }, h('div', { style: { ...styles.barFill, width: `${share(item)}%` } })),
                ),
              ),
            ),
          ),
        ),
      );
    }

    function apply(ctx, config) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { en, 'pt-BR': ptBR }), 'token-usage: dictionaries');
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 20,
            locale: NS,
            label: () => t('panel'),
          },
          PanelIcon,
        ),
      );
      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({
              t,
              locale: ctx.locale.getLocale?.()?.active ?? 'pt-BR',
              refreshSeconds: Number(config?.refreshSeconds) || 60,
            }),
          },
          Panel,
        ),
      );
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
