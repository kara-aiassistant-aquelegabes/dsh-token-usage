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
      provider: 'Provider',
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
      language: 'Language',
      daySelected: 'Selected day',
      dayClear: 'Show period',
      dayShare: '{value} of the series',
      dayPosition: 'day {index} of {total}',
      dayModels: '{value} of {total} models',
      callsCount: '{value} calls',
      dayMostExpensive: 'Most expensive model',
      dayNoModels: 'No usage on this day.',
      dayAria: '{date}, {value}',
      dayTableHint: 'Models used only on this day',
      noteRemoteError: 'The official reading is unavailable: the quota shown is the last known value or the local estimate.',
      noteRemoteStale: 'The official reading failed; quota numbers may be out of date.',
      noteRemoteDisabled: 'The official reading is off in the configuration; only the local measurement is available.',
      noteUnpriced: 'No price in the profile: {models}. Tokens count, cost does not.',
      noteScanError: 'The log scan failed; the per-model breakdown may be incomplete.',
      noteScanErrors: '{value} sessions could not be read.',
      notePurchasedFromSummary: 'Purchased credit paid part of this cycle. The provider has no purchase list, so this is the spend, not the top-ups.',
      notePurchasedFromBalance: 'Only the purchased balance is available; the provider did not say how much of it the cycle used.',
      purchased: 'Bought',
      purchasedHint: 'Credit bought on demand, separate from the plan pool.',
      purchasedTitle: 'Bought credit',
      purchasedLeft: 'left',
      purchasedRemaining: 'Balance',
      purchasedSpent: 'Used in the cycle',
      purchasedNone: 'Not used in this cycle',
      purchasedShare: '{value} of the cycle spend',
      moatSaved: 'estimated saving vs list price',
      moatApplied: 'applied',
      moatEstimate: 'estimate',
      moatEstimateHint: 'Local estimate: the same calls at both published rates. The provider has no route for what the membership saved.',
      moatAppliedHint: 'The provider plan spend matches the member price, so the membership is being billed at the member rate.',
      moatCalls: '{value} calls',
      moatNoCalls: 'no member model in this cycle',
      moatListPrice: 'At the list price',
      moatMemberPrice: 'At the member price',
      moatSubscription: 'Subscription {value} per month',
      cycles: 'Cycles',
      cyclesHint: 'Kept by this plugin. The provider has no statement route.',
      cycleClosed: 'closed',
      balance: 'Bought left',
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
      provider: 'Provedor',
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
      language: 'Idioma',
      daySelected: 'Dia selecionado',
      dayClear: 'Ver o período',
      dayShare: '{value} da série',
      dayPosition: 'dia {index} de {total}',
      dayModels: '{value} de {total} modelos',
      callsCount: '{value} chamadas',
      dayMostExpensive: 'Modelo mais caro',
      dayNoModels: 'Sem uso neste dia.',
      dayAria: '{date}, {value}',
      dayTableHint: 'Modelos usados só neste dia',
      noteRemoteError: 'A leitura oficial está indisponível: a cota exibida é a última conhecida ou a estimativa local.',
      noteRemoteStale: 'A leitura oficial falhou; os números de cota podem estar desatualizados.',
      noteRemoteDisabled: 'A leitura oficial está desligada na configuração; só a medição local está disponível.',
      noteUnpriced: 'Sem preço no perfil: {models}. Os tokens contam, o custo não.',
      noteScanError: 'A varredura dos logs falhou; a quebra por modelo pode estar incompleta.',
      noteScanErrors: '{value} sessões não puderam ser lidas.',
      notePurchasedFromSummary: 'Crédito comprado pagou parte deste ciclo. O provedor não tem lista de compras, então isto é o gasto, não as recargas.',
      notePurchasedFromBalance: 'Só o saldo comprado está disponível; o provedor não disse quanto o ciclo usou dele.',
      purchased: 'Comprados',
      purchasedHint: 'Crédito comprado sob demanda, fora do bolo do plano.',
      purchasedTitle: 'Crédito comprado',
      purchasedLeft: 'restante',
      purchasedRemaining: 'Saldo',
      purchasedSpent: 'Usado no ciclo',
      purchasedNone: 'Sem uso neste ciclo',
      purchasedShare: '{value} do custo do ciclo',
      moatSaved: 'economia estimada vs. lista',
      moatApplied: 'aplicado',
      moatEstimate: 'estimativa',
      moatEstimateHint: 'Estimativa local: as mesmas chamadas nas duas tarifas publicadas. O provedor não tem rota para o que o membership economizou.',
      moatAppliedHint: 'O gasto do plano bate com a tarifa de membro, então a cobrança está sendo feita nela.',
      moatCalls: '{value} chamadas',
      moatNoCalls: 'nenhum modelo do membership neste ciclo',
      moatListPrice: 'Na tarifa de lista',
      moatMemberPrice: 'Na tarifa de membro',
      moatSubscription: 'Assinatura {value} por mês',
      cycles: 'Ciclos',
      cyclesHint: 'Guardado por este plugin. O provedor não tem rota de extrato.',
      cycleClosed: 'fechado',
      balance: 'Comprados restantes',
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
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: 'transparent',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        cursor: 'pointer',
      },
      tabActive: {
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-alias-bg-layer-2)',
        // `border` from `tab` is a shorthand, so the active state overrides the
        // color only; mixing the two would warn on every rerender.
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

    /**
     * The two languages this panel ships, in the order the selector shows them.
     *
     * The panel follows the Host locale until someone picks one here; that
     * choice is remembered for the next visit.
     */
    const LANGUAGES = [
      { id: 'pt-BR', label: 'Português (BR)' },
      { id: 'en', label: 'English' },
    ];
    const LANGUAGE_KEY = 'token-usage:language';
    /** The provider the panel was last showing; empty means "first account". */
    const ACCOUNT_KEY = 'token-usage:account';

    /** @returns {string|null} */
    function readSavedLanguage() {
      try {
        const value = window.localStorage.getItem(LANGUAGE_KEY);
        return LANGUAGES.some((language) => language.id === value) ? value : null;
      } catch {
        return null;
      }
    }

    /** @param {string} id */
    function saveLanguage(id) {
      try {
        window.localStorage.setItem(LANGUAGE_KEY, id);
      } catch {
        /* a private window can refuse storage; the panel still works this session */
      }
    }

    /** @returns {string|null} */
    function readSavedAccount() {
      try {
        const value = window.localStorage.getItem(ACCOUNT_KEY);
        return typeof value === 'string' && value.length > 0 ? value : null;
      } catch {
        return null;
      }
    }

    /** @param {string} id */
    function saveAccount(id) {
      try {
        window.localStorage.setItem(ACCOUNT_KEY, id);
      } catch {
        /* a private window can refuse storage; the picker still works this session */
      }
    }

    /** The globe the language trigger shows. */
    function LanguageIcon() {
      return h(
        'svg',
        { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, style: { display: 'block', opacity: 0.8 } },
        h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', {
          d: 'M3 12h18M12 3c2.4 2.7 2.4 15.3 0 18M12 3c-2.4 2.7-2.4 15.3 0 18',
          stroke: 'currentColor',
          strokeWidth: 1.6,
        }),
      );
    }

    /** The server the provider trigger shows. */
    function ProviderIcon() {
      return h(
        'svg',
        { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, style: { display: 'block', opacity: 0.8 } },
        h('rect', { x: 3, y: 4, width: 18, height: 7, rx: 1.6, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('rect', { x: 3, y: 13, width: 18, height: 7, rx: 1.6, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M7 7.5h.01M7 16.5h.01', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
      );
    }

    /**
     * Generic picker.
     *
     * A plain button that opens a small list, so it needs no stylesheet and no
     * Harness primitive: the panel renders inside the shell with inline styles
     * only. The options are real buttons, so Tab, Enter and Space select one;
     * arrow keys move inside the list and Escape closes it, returning focus to
     * the trigger.
     *
     * @param {object} props value, options, onChange, label, icon, optionLabel.
     */
    function Picker(props) {
      const { value, options, onChange, label, icon } = props;
      const [open, setOpen] = React.useState(false);
      const box = React.useRef(null);
      const trigger = React.useRef(null);
      const active = options.find((option) => option.id === value) ?? options[0];

      const close = React.useCallback((focusTrigger) => {
        setOpen(false);
        if (focusTrigger) trigger.current?.focus?.();
      }, []);

      React.useEffect(() => {
        if (!open) return undefined;
        const onPointer = (event) => {
          if (box.current !== null && !box.current.contains(event.target)) close(false);
        };
        const onKey = (event) => {
          if (event.key === 'Escape') close(true);
        };
        document.addEventListener('mousedown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
          document.removeEventListener('mousedown', onPointer);
          document.removeEventListener('keydown', onKey);
        };
      }, [open, close]);

      // Move focus into the list when it opens, so a keyboard user lands on an
      // option instead of tabbing through the header again.
      React.useEffect(() => {
        if (!open) return;
        const found = box.current?.querySelectorAll?.('button[role="option"]');
        if (found === undefined || found.length === 0) return;
        const picked = [...found].find((option) => option.getAttribute?.('aria-selected') === 'true');
        (picked ?? found[0])?.focus?.();
      }, [open]);

      const onListKeyDown = (event) => {
        const found = [...(box.current?.querySelectorAll?.('button[role="option"]') ?? [])];
        if (found.length === 0) return;
        const index = found.indexOf(document.activeElement);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.key === 'ArrowDown' ? 1 : -1;
          found[(index + step + found.length) % found.length]?.focus?.();
        } else if (event.key === 'Home') {
          event.preventDefault();
          found[0]?.focus?.();
        } else if (event.key === 'End') {
          event.preventDefault();
          found[found.length - 1]?.focus?.();
        }
      };

      return h(
        'div',
        { ref: box, style: { position: 'relative', display: 'inline-flex' } },
        h(
          'button',
          {
            ref: trigger,
            type: 'button',
            style: { ...styles.button, display: 'inline-flex', alignItems: 'center', gap: 6 },
            'aria-label': label,
            'aria-haspopup': 'listbox',
            'aria-expanded': open,
            title: label,
            onClick: () => setOpen((current) => !current),
          },
          icon ?? null,
          active?.label ?? label,
        ),
        open
          ? h(
              'div',
              {
                role: 'listbox',
                'aria-label': label,
                onKeyDown: onListKeyDown,
                style: {
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  zIndex: 30,
                  margin: 0,
                  padding: 4,
                  minWidth: 170,
                  maxWidth: 'min(320px, 90vw)',
                  display: 'grid',
                  gap: 2,
                  border: '1px solid var(--dsw-alias-border-l2)',
                  borderRadius: 8,
                  background: 'var(--dsw-alias-bg-layer-1)',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.16)',
                },
              },
              options.map((option) =>
                h(
                  'button',
                  {
                    key: option.id,
                    type: 'button',
                    role: 'option',
                    'aria-selected': option.id === value,
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      width: '100%',
                      textAlign: 'left',
                      font: 'inherit',
                      padding: '6px 10px',
                      border: 'none',
                      borderRadius: 6,
                      cursor: 'pointer',
                      fontSize: 12.5,
                      lineHeight: 1.5,
                      color: 'var(--dsw-alias-label-primary)',
                      background: option.id === value ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
                    },
                    onClick: () => {
                      onChange(option.id);
                      close(true);
                    },
                  },
                  option.dot === undefined
                    ? null
                    : h('span', { style: { ...styles.dot, flex: 'none', background: option.dot } }),
                  h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, option.label),
                ),
              ),
            )
          : null,
      );
    }

    function Panel(props) {
      const hostT = props.t;
      // The Harness locale decides the first render. A locale such as "en-US"
      // still means English; anything that is not English falls back to
      // Portuguese, which is the language this panel shipped in.
      const [language, setLanguage] = React.useState(() => {
        const saved = readSavedLanguage();
        if (saved !== null) return saved;
        return String(props.locale ?? '').toLowerCase().startsWith('en') ? 'en' : 'pt-BR';
      });
      // The dictionary of the chosen language, with the module dictionary as
      // the fallback for any key not yet translated.
      const dictionary = language === 'en' ? en : ptBR;
      const t = React.useCallback(
        (key, params) => {
          const template = dictionary[key] ?? hostT(key, params) ?? key;
          if (params === undefined || typeof template !== 'string') return template;
          return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
        },
        [dictionary, hostT],
      );
      const locale = language;
      const refreshSeconds = Number(props.refreshSeconds) > 0 ? Number(props.refreshSeconds) : 60;
      const [data, setData] = React.useState(null);
      const [error, setError] = React.useState(null);
      const [loading, setLoading] = React.useState(true);
      const [period, setPeriod] = React.useState('cycle');
      const [selectedDay, setSelectedDay] = React.useState(null);
      const [tick, setTick] = React.useState(0);
      const narrow = useMediaQuery('(max-width: 700px)');

      const chooseLanguage = (id) => {
        setLanguage(id);
        saveLanguage(id);
      };

      // Which account the page is showing. The saved choice only applies while
      // that account still exists: an adapter removed from the profile must not
      // leave the panel pointing at nothing.
      const accounts = Array.isArray(data?.accounts) ? data.accounts : [];
      const [chosen, setChosen] = React.useState(() => readSavedAccount());
      const account =
        accounts.find((item) => item.id === chosen) ??
        accounts.find((item) => item.id === readSavedAccount()) ??
        accounts.find((item) => item.hasUsage) ??
        accounts[0] ??
        null;

      const chooseAccount = (id) => {
        setChosen(id);
        saveAccount(id);
        // The open day belongs to the account that was on screen.
        setSelectedDay(null);
      };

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

      // The remote status of the account on screen, not the global one: with a
      // second provider the header must not claim the first one's state.
      const status = account?.remoteStatus ?? (data === null ? 'error' : 'disabled');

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
      // The weekday matters when a single day is opened: "sexta, 05/12".
      const fullDay = (value) => {
        const parsed = typeof value === 'string' ? Date.parse(`${value.slice(0, 10)}T12:00:00`) : NaN;
        if (!Number.isFinite(parsed)) return day(value);
        return new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }).format(parsed);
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
      const days = account?.days ?? [];
      // The day picked in the chart wins over the period tabs; picking one again
      // clears it, and so does the "show period" button.
      const dayEntry = selectedDay === null ? null : days.find((item) => item.date === selectedDay) ?? null;
      const models =
        dayEntry !== null ? (Array.isArray(dayEntry.models) ? dayEntry.models : []) : account?.modelsByPeriod?.[period] ?? [];
      const tableLabel = dayEntry !== null ? fullDay(dayEntry.date) : t('period');
      const seriesTotal = days.reduce((sum, item) => sum + (item.usd ?? 0), 0);
      const maxBar = Math.max(0, ...days.map((item) => item.usd ?? 0));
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
                // With a provider picker the name is already on the trigger, so
                // the line carries the facts that the trigger cannot.
                account.plan ? `${t('plan')} ${account.plan}` : null,
                status !== 'disabled'
                  ? t('cycle', { start: stamp(account.period?.start), end: stamp(account.period?.end) })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || t('subtitle')
            : t('subtitle'),
        ),
      );
      // One provider means no picker: the header stays exactly as it was.
      const accountOptions = accounts.map((item) => ({
        id: item.id,
        label: item.displayName ?? item.id,
        dot:
          item.remoteStatus === 'ok'
            ? 'var(--dsw-alias-state-success-primary)'
            : item.remoteStatus === 'stale'
              ? 'var(--dsw-alias-state-warn-primary)'
              : item.remoteStatus === 'error'
                ? 'var(--dsw-alias-state-error-primary)'
                : 'var(--dsw-alias-state-idle-primary)',
      }));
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
        accounts.length > 1
          ? h(Picker, {
              value: account?.id,
              options: accountOptions,
              onChange: chooseAccount,
              label: t('provider'),
              icon: h(ProviderIcon, null),
            })
          : null,
        h(Picker, {
          value: language,
          options: LANGUAGES,
          onChange: chooseLanguage,
          label: t('language'),
          icon: h(LanguageIcon, null),
        }),
        h(
          'button',
          {
            type: 'button',
            style: styles.button,
            'data-refresh': true,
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
                          window.id === 'monthly' && account.credits !== null && account.credits.purchasedRemaining > 0
                            ? h('span', { title: t('purchasedHint') }, `${t('purchased')}: ${money(account.credits.purchasedRemaining)}`)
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
                  h(PurchasedCard, { t, account, money, percent }),
                  h(MoatCard, { t, account, money, percent, narrow }),
                  account.reconciliation
                    ? h(
                        'p',
                        { style: styles.note },
                        t('reconciliation', {
                          provider: money(account.reconciliation.providerUsd),
                          local: money(account.reconciliation.localUsd),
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
                    h(DayChart, {
                      days,
                      max: maxBar,
                      money,
                      tokens,
                      exactTokens,
                      day,
                      fullDay,
                      narrow,
                      t,
                      selected: selectedDay,
                      onSelect: (date) => setSelectedDay((current) => (current === date ? null : date)),
                    }),
                  ),
                  dayEntry !== null
                    ? h(
                        'div',
                        { style: styles.section },
                        h(DayDetail, {
                          day: dayEntry,
                          seriesTotal,
                          dayCount: days.length,
                          money,
                          tokens,
                          exactTokens,
                          fullDay,
                          t,
                          locale,
                          narrow,
                          onClear: () => setSelectedDay(null),
                          positionOf: (date) => {
                            const index = days.findIndex((item) => item.date === date);
                            return index < 0 ? null : index + 1;
                          },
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
                          gap: narrow ? 6 : 10,
                        },
                      },
                      h('h2', { style: styles.sectionTitle }, tableLabel),
                      dayEntry !== null ? h('span', { style: styles.sectionHint }, t('dayTableHint')) : null,
                      h(
                        'div',
                        {
                          style: {
                            ...styles.tabs,
                            marginLeft: narrow ? 0 : 'auto',
                            width: narrow ? '100%' : 'auto',
                            justifyContent: narrow ? 'flex-start' : 'flex-end',
                            opacity: dayEntry !== null ? 0.5 : 1,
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
                              'aria-selected': dayEntry === null && period === id,
                              style: dayEntry === null && period === id ? { ...styles.tab, ...styles.tabActive } : styles.tab,
                              onClick: () => {
                                setSelectedDay(null);
                                setPeriod(id);
                              },
                            },
                            periodLabel(id),
                          ),
                        ),
                      ),
                    ),
                    models.length === 0
                      ? h('p', { style: styles.note }, dayEntry !== null ? t('dayNoModels') : t('noModels'))
                      : h(ModelTable, {
                          models,
                          total: dayEntry !== null ? dayEntry.usd : periods?.[period]?.localUsd ?? 0,
                          t,
                          money,
                          tokens,
                          exactTokens,
                          locale,
                          narrow,
                        }),
                  ),
                  h(CyclesSection, { t, account, money, stamp, day, narrow }),
                ),
            h(
              'div',
              { style: { display: 'grid', gap: 6, marginTop: 4 } },
              (data.notes ?? [])
                .filter((note) => typeof note === 'string' || note.scope === 'global')
                .map((note, index) =>
                  h('p', { key: `g${index}`, style: styles.note }, typeof note === 'string' ? note : t(note.code, note.params)),
                ),
              (account?.notes ?? []).map((note, index) =>
                h('p', { key: `a${index}`, style: styles.note }, typeof note === 'string' ? note : t(note.code, note.params)),
              ),
              h('p', { style: styles.note }, status === 'ok' || status === 'stale' ? t('footerProvider') : t('footerLocal')),
              h('p', { style: styles.note }, t('footerAlpha')),
              h('p', { style: styles.note }, t('privacy')),
            ),
          ),
        ),
      );
    }

    /**
     * The 30-day bar chart.
     *
     * Every bar is a button because picking one is the whole point: the day
     * that is open stays highlighted and the rest of the page follows it.
     * Keyboard access comes from the native button, and each one announces the
     * day and the amount.
     */
    function DayChart(props) {
      const { days, max, money, tokens, day, fullDay, narrow, t, selected, onSelect } = props;
      if (days.length === 0) return null;
      const todayKey = days[days.length - 1]?.date;
      const height = narrow ? 110 : 140;
      const last = days.length - 1;
      const labels = [...new Set([0, Math.round(last / 3), Math.round((last * 2) / 3), last])];
      const anySelected = typeof selected === 'string' && selected.length > 0;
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
            role: 'group',
            'aria-label': t('daySeries'),
          },
          days.map((item) => {
            const pct = max > 0 ? Math.max(item.usd > 0 ? 2 : 0, Math.round((item.usd / max) * 100)) : 0;
            const isSelected = item.date === selected;
            const isToday = item.date === todayKey;
            const fill = isSelected
              ? 'var(--dsw-alias-brand-primary)'
              : isToday
                ? 'var(--dsw-alias-brand-primary)'
                : 'color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent)';
            const summary = t('dayAria', { date: fullDay(item.date), value: money(item.usd) });
            return h(
              'button',
              {
                key: item.date,
                type: 'button',
                title: `${fullDay(item.date)}: ${money(item.usd)} · ${tokens(item.tokens.total)} tokens`,
                'aria-label': summary,
                'aria-pressed': isSelected,
                'data-day': item.date,
                style: {
                  flex: '1 1 0',
                  minWidth: 0,
                  height: '100%',
                  display: 'flex',
                  alignItems: 'flex-end',
                  padding: 0,
                  border: 'none',
                  borderRadius: 3,
                  // A selected bar sits on the layer token, so the pick is
                  // visible even when the bar itself is almost empty.
                  background: isSelected ? 'var(--dsw-alias-bg-layer-2)' : 'transparent',
                  // Only the picked or hovered bar reacts; the chart stays calm.
                  opacity: !anySelected || isSelected ? 1 : 0.55,
                  cursor: 'pointer',
                  transition: 'opacity 120ms ease, background 120ms ease',
                  outlineOffset: 2,
                },
                onClick: () => onSelect?.(item.date),
                onMouseEnter: (event) => {
                  event.currentTarget.style.background = 'var(--dsw-alias-bg-layer-2)';
                },
                onMouseLeave: (event) => {
                  event.currentTarget.style.background = isSelected ? 'var(--dsw-alias-bg-layer-2)' : 'transparent';
                },
              },
              h('span', {
                style: {
                  display: 'block',
                  width: '100%',
                  height: `${pct}%`,
                  minHeight: item.usd > 0 ? 2 : 0,
                  borderRadius: '2px 2px 0 0',
                  background: fill,
                  boxShadow: isSelected ? '0 0 0 1.5px var(--dsw-alias-brand-primary)' : 'none',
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

    /**
     * The open day, in its own card below the chart.
     *
     * It restates the day's totals and names the most expensive model, so the
     * answer is readable without scrolling back up to the chart.
     */
    function DayDetail(props) {
      const { day: entry, seriesTotal, dayCount, money, tokens, exactTokens, fullDay, t, locale, narrow, onClear, positionOf } = props;
      const likeCard = { ...styles.card, display: 'grid', gap: 10 };
      const share = seriesTotal > 0 ? entry.usd / seriesTotal : 0;
      const models = Array.isArray(entry.models) ? entry.models : [];
      const withUsage = models.filter((model) => model.requests > 0).length;
      const top = models.length > 0 ? models[0] : null;
      // Which of the 30 days this one is, counted from the oldest bar.
      const position = typeof positionOf === 'function' ? positionOf(entry.date) : null;

      return h(
        'div',
        { style: likeCard },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' } },
          h('div', { style: styles.cardLabel }, t('daySelected')),
          h('div', { style: { fontSize: 14, fontWeight: 600 } }, fullDay(entry.date)),
          h(
            'button',
            {
              type: 'button',
              style: { ...styles.tab, ...styles.tabActive, marginLeft: narrow ? 0 : 'auto' },
              onClick: onClear,
            },
            t('dayClear'),
          ),
        ),
        h(
          'div',
          { style: { ...styles.grid4, gap: 10 } },
          h(
            'div',
            null,
            h('div', { style: styles.cardLabel }, t('cost')),
            h('div', { style: { ...styles.money, marginTop: 2 } }, money(entry.usd)),
            h(
              'div',
              { style: styles.meta },
              h('span', null, seriesTotal > 0 ? t('dayShare', { value: percentOf(share) }) : '—'),
              position === null ? null : h('span', null, t('dayPosition', { index: position, total: dayCount })),
            ),
          ),
          h(
            'div',
            null,
            h('div', { style: styles.cardLabel }, t('requests')),
            h('div', { style: { ...styles.money, marginTop: 2 } }, new Intl.NumberFormat(locale ?? 'pt-BR').format(entry.requests)),
            h(
              'div',
              { style: styles.meta },
              h('span', null, models.length === 0 ? t('dayNoModels') : t('dayModels', { value: withUsage, total: models.length })),
            ),
          ),
          h(
            'div',
            null,
            h('div', { style: styles.cardLabel }, t('tokens')),
            h('div', { style: { ...styles.money, marginTop: 2 }, title: exactTokens(entry.tokens.total) }, tokens(entry.tokens.total)),
            h(
              'div',
              { style: styles.meta },
              h('span', { title: exactTokens(entry.tokens.input) }, `${t('input')} ${tokens(entry.tokens.input)}`),
              h('span', { title: exactTokens(entry.tokens.output) }, `${t('output')} ${tokens(entry.tokens.output)}`),
            ),
          ),
          h(
            'div',
            null,
            h('div', { style: styles.cardLabel }, t('dayMostExpensive')),
            h(
              'div',
              { style: { ...styles.money, marginTop: 2, fontSize: 14, overflowWrap: 'anywhere', fontFamily: 'var(--dsw-font-mono, ui-monospace, Menlo, monospace)' } },
              top === null ? '—' : top.model,
            ),
            h(
              'div',
              { style: styles.meta },
              h('span', null, top === null ? '—' : money(top.usd)),
              h('span', null, top === null ? '' : t('callsCount', { value: new Intl.NumberFormat(locale ?? 'pt-BR').format(top.requests) })),
            ),
          ),
        ),
      );
    }

    /** @param {number} value */
    function percentOf(value) {
      return `${Math.round((value ?? 0) * 100)}%`;
    }


    /**
     * Purchased credit: what on-demand left, and how much of the cycle it paid.
     *
     * The provider has no purchase list, so this card never claims one. It shows
     * the balance the account endpoint reports and the part of the cycle spend
     * the summary attributes to that bucket.
     */
    function PurchasedCard(props) {
      const { t, account, money, percent } = props;
      const purchased = account?.purchased;
      if (purchased === null || purchased === undefined) return null;
      const cycle = account.cycleTotals;
      const share = cycle !== null && cycle !== undefined && cycle.cost > 0 ? cycle.purchased / cycle.cost : null;
      const rows = [
        h('span', null, `${t('purchasedRemaining')}: ${money(purchased.remaining)}`),
        cycle !== null && cycle !== undefined && cycle.purchased > 0
          ? h('span', null, `${t('purchasedSpent')}: ${money(cycle.purchased)}`)
          : h('span', null, t('purchasedNone')),
      ];
      if (share !== null && share > 0) rows.push(h('span', null, t('purchasedShare', { value: percent(share) })));
      return h(
        'div',
        { style: styles.card, 'data-purchased': true },
        h('div', { style: styles.cardLabel }, t('purchasedTitle')),
        h(
          'div',
          { style: styles.money },
          money(purchased.remaining),
          h('span', { style: styles.moneySmall }, ` ${t('purchasedLeft')}`),
        ),
        h('div', { style: styles.meta }, rows),
        purchased.spentToday !== null && purchased.spentToday !== undefined
          ? h('div', { style: styles.meta }, h('span', null, `${t('today')}: ${money(purchased.spentToday)}`))
          : null,
      );
    }

    /**
     * The membership card: the estimate, the verdict and the models involved.
     *
     * The estimate is local arithmetic over the published member rates. The
     * verdict only says "applied" when the provider's own plan spend matches
     * that arithmetic; anything else is reported as an estimate, because a
     * saving that cannot be confirmed is worse than an honest "cannot tell".
     */
    function MoatCard(props) {
      const { t, account, money, percent } = props;
      const moat = account?.moat;
      if (moat === null || moat === undefined || moat.membership === null) return null;
      const estimate = moat.estimate ?? {};
      const applied = moat.applied === 'provider';
      return h(
        'div',
        { style: styles.card, 'data-moat': true },
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' } },
          h('span', { style: styles.cardLabel }, `${moat.membership.label} · ${t('moatSaved')}`),
          h(
            'span',
            {
              style: { ...styles.pill, fontSize: 10.5 },
              title: applied ? t('moatAppliedHint') : t('moatEstimateHint'),
            },
            applied ? t('moatApplied') : t('moatEstimate'),
          ),
        ),
        h(
          'div',
          { style: styles.money },
          money(estimate.savedUsd ?? 0),
          h('span', { style: styles.moneySmall }, estimate.calls > 0 ? ` · ${t('moatCalls', { value: estimate.calls })}` : ` · ${t('moatNoCalls')}`),
        ),
        h(
          'div',
          { style: styles.meta },
          h('span', null, `${t('moatListPrice')}: ${money(estimate.listUsd ?? 0)}`),
          h('span', null, `${t('moatMemberPrice')}: ${money(estimate.memberUsd ?? 0)}`),
          estimate.savedShare > 0 ? h('span', null, percent(estimate.savedShare)) : null,
        ),
        Array.isArray(estimate.models) && estimate.models.length > 0
          ? h(
              'div',
              { style: { ...styles.meta, flexWrap: 'wrap' } },
              estimate.models.slice(0, 4).map((model) => h('span', { key: model, style: styles.mono }, model)),
            )
          : null,
        moat.membership.perMonthUsd > 0
          ? h('div', { style: styles.meta }, h('span', null, t('moatSubscription', { value: money(moat.membership.perMonthUsd) })))
          : null,
      );
    }

    /**
     * The cycle history the Host keeps, because the provider has no statement.
     *
     * The newest cycle is the one on screen, so the table answers "where did the
     * last months go" without a second view.
     */
    function CyclesSection(props) {
      const { t, account, money, stamp, narrow } = props;
      const cycles = Array.isArray(account?.cycles) ? account.cycles : [];
      if (cycles.length === 0) return null;
      const rows = cycles.slice(0, 12);
      const cell = (content, key) => h('td', { key, style: styles.td }, content);
      return h(
        'div',
        { style: styles.section, 'data-cycles': true },
        h(
          'div',
          { style: { ...styles.sectionHead, flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'baseline', gap: narrow ? 2 : 10 } },
          h('h2', { style: styles.sectionTitle }, t('cycles')),
          h('span', { style: styles.sectionHint }, t('cyclesHint')),
        ),
        h(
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
                h('th', { style: { ...styles.th, ...styles.thLeft } }, t('cycle')),
                h('th', { style: styles.th }, t('plan')),
                h('th', { style: styles.th }, t('purchased')),
                h('th', { style: styles.th }, t('balance')),
              ),
            ),
            h(
              'tbody',
              null,
              rows.map((entry, index) =>
                h(
                  'tr',
                  { key: `${entry.accountId}:${entry.start}` },
                  h('td', { style: { ...styles.td, ...styles.tdLeft } }, `${stamp(entry.start)} – ${stamp(entry.end)}`),
                  cell(money(entry.spend?.monthly ?? 0)),
                  cell(money(entry.spend?.purchased ?? 0)),
                  cell(index === 0 ? money(entry.balances?.purchasedRemaining ?? 0) : t('cycleClosed')),
                ),
              ),
            ),
          ),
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
