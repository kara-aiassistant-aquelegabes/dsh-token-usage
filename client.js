/**
 * Token usage panel.
 *
 * One global sidebar entry and one central page. The page reads a single
 * same-origin JSON route served by this bundle's Host half; it never sees the
 * provider credential and never computes usage from the transcript.
 *
 * The rendering uses the host theme tokens and the shared UI primitives, so
 * light and dark follow the shell and controls match the rest of the Harness.
 * React and the primitive atoms come from the browser module table; the
 * factory stays lazy-CJS.
 *
 * @module @kara/dsh-token-usage/client
 */
window.__ModuleLoader__.load({
  id: '@kara/dsh-token-usage',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const {
      Button,
      Tooltip,
      IconSettingsOutlineRegular,
      IconRefreshOutlineRegular,
      SegmentedTabs,
      Switch,
      Input,
      Menu,
    } = require('@deepseek-ai/dsh-client-ui-primitives/client');

    const PACKAGE_NAME = '@kara/dsh-token-usage';
    const NS = 'token-usage';
    const PANEL_ID = 'token-usage';
    const CONFIG_NAMESPACE = 'token-usage';
    const ROUTE = '/token-usage/summary';
    const PANEL_IDS = ['windows', 'periods', 'purchased', 'moat', 'daily', 'models', 'cycles'];
    const PANEL_COPY = {
      windows: { label: 'panelWindows', hint: 'panelWindowsHint' },
      periods: { label: 'panelPeriods', hint: 'panelPeriodsHint' },
      purchased: { label: 'panelPurchased', hint: 'panelPurchasedHint' },
      moat: { label: 'panelMoat', hint: 'panelMoatHint' },
      daily: { label: 'panelDaily', hint: 'panelDailyHint' },
      models: { label: 'panelModels', hint: 'panelModelsHint' },
      cycles: { label: 'panelCycles', hint: 'panelCyclesHint' },
    };

    const en = {
      panel: 'Usage',
      title: 'Usage and spend',
      subtitle: 'Tokens measured by the harness, provider quota when the provider exposes it.',
      refresh: 'Refresh',
      updated: 'updated {value} ago',
      loading: 'Loading usage',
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
      noLocalUsage: 'No calls through DSH recorded yet. The meters above come from the provider.',
      noModels: 'No usage in this period.',
      errorTitle: 'Could not read usage',
      errorRetry: 'Try again',
      errorHttp: 'HTTP {status}',
      unreachable: 'The Host did not answer.',
      reconciliation: 'Today: provider {provider}, local estimate {local}',
      unpriced: 'Without a price',
      footerProvider:
        'Quota and spend come from the provider account API used by its own CLI. The per-model breakdown is a local estimate from exact token counts.',
      footerQuota:
        'The percentage quota comes from the provider. Dollar values and the per-model breakdown are local estimates from exact token counts.',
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
      purchased: 'Bought',
      purchasedLabel: 'purchased',
      free: 'free',
      unknownModel: 'unpriced model',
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
      purchasedHint: 'Credit bought on demand, separate from the plan pool.',
      used: 'used',
      remaining: '{value} remaining',
      limitReached: 'limit reached',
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
      durationDays: '{days}d {hours}h',
      durationHours: '{hours}h {minutes}m',
      durationMinutes: '{minutes}m',
      cycleColumn: 'Cycle',
      chooseProvider: 'Select a provider',
      searchProviders: 'Search providers',
      noProviders: 'No matching providers',
      clearSearch: 'Clear search',
      openSettings: 'Open settings',
      openSettingsFailed: 'Settings are unavailable right now.',
      settingsTitle: 'Token usage settings',
      settingsIntro: 'Panel and provider reading settings. Changes apply when you save.',
      settingsCategories: 'Settings categories',
      settingsGeneral: 'General',
      settingsRemote: 'Remote',
      settingsOptions: 'Options',
      settingsRemoteOptions: 'Remote reading',
      settingsPanelOptions: 'Visible panels',
      panelWindows: 'Quota windows',
      panelWindowsHint: 'The 5-hour, weekly and cycle quota cards.',
      panelPeriods: 'Period totals',
      panelPeriodsHint: 'The today, last 7 days, cycle and all-time cards.',
      panelPurchased: 'Purchased credit',
      panelPurchasedHint: 'The bought credit balance and how much of the cycle it paid.',
      panelMoat: 'MOAT membership',
      panelMoatHint: 'The estimated membership saving against the list price.',
      panelDaily: '30-day series',
      panelDailyHint: 'The bar chart and the selected-day detail.',
      panelModels: 'Model table',
      panelModelsHint: 'The per-model breakdown and the period tabs.',
      panelCycles: 'Cycle history',
      panelCyclesHint: 'The cycle history kept by this plugin.',
      panelsAllHidden: 'All panels are hidden. Open settings to show them again.',
      panelsNoData: 'No visible panel has data for this account.',
      settingsYamlOnly: 'Accounts, dataDir, remote.credential and remote.baseURL are edited in the bundle YAML only and stay out of this form.',
      settingTimeZone: 'Time zone',
      settingTimeZoneHint: 'Time zone for the day, week and month buckets, for example America/Sao_Paulo.',
      settingRefreshSeconds: 'Refresh interval (seconds)',
      settingRefreshSecondsHint: 'How often the panel reloads, from 10 to 3600 seconds.',
      settingRemoteEnabled: 'Read from the provider API',
      settingRemoteEnabledHint: 'Fetch the official quota and summary from the provider. Turning it off leaves only the local measurement.',
      settingRemoteTimeout: 'Request timeout (ms)',
      settingRemoteTimeoutHint: 'Deadline of each remote reading, from 1000 to 30000 ms.',
      settingRemoteCacheSeconds: 'Cache lifetime (seconds)',
      settingRemoteCacheSecondsHint: 'How long a remote reading is reused, from 10 to 600 seconds.',
      settingRemoteCreditsHistory: 'Keep credit history',
      settingRemoteCreditsHistoryHint: 'Store one entry per provider cycle in credits.json, because the provider API has no history route.',
      settingRemoteCyclesKept: 'Cycles kept per account',
      settingRemoteCyclesKeptHint: 'How many past cycles are stored per account, from 1 to 120.',
      settingsSave: 'Save',
      settingsSaving: 'Saving…',
      settingsSaved: 'Saved',
      settingsSaveFailed: 'The Host did not accept the change.',
      settingsRestore: 'Restore',
      settingsLoading: 'Loading settings…',
      settingsUnavailable: 'Settings are unavailable: the configuration service is not running or this namespace is not served.',
      settingsReadOnly: 'The Host configuration is read-only.',
      settingsInvalid: 'Check the values: numbers must stay within their ranges and the time zone cannot be empty.',
      settingsDirty: 'Unsaved changes',
    };

    const pt = {
      panel: 'Consumo',
      title: 'Uso e consumo',
      subtitle: 'Tokens medidos pelo harness, cota do provedor quando ele expõe isso.',
      refresh: 'Atualizar',
      updated: 'atualizado há {value}',
      loading: 'Carregando o consumo',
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
      noLocalUsage: 'Nenhuma chamada pelo DSH registrada ainda. Os medidores acima vêm do provedor.',
      noModels: 'Sem uso neste período.',
      errorTitle: 'Não foi possível ler o consumo',
      errorRetry: 'Tentar de novo',
      errorHttp: 'HTTP {status}',
      unreachable: 'O Host não respondeu.',
      reconciliation: 'Hoje: provedor {provider}, estimativa local {local}',
      unpriced: 'Sem preço',
      footerProvider:
        'Cota e gasto vêm da API da conta que o próprio CLI do provedor usa. A quebra por modelo é estimativa local a partir dos tokens exatos.',
      footerQuota:
        'A cota em porcentagem vem do provedor. Os valores em dólares e a quebra por modelo são estimativas locais a partir dos tokens exatos.',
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
      purchased: 'Comprados',
      purchasedLabel: 'comprado',
      free: 'grátis',
      unknownModel: 'modelo sem preço',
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
      purchasedHint: 'Crédito comprado sob demanda, fora do bolo do plano.',
      used: 'usado',
      remaining: '{value} restante',
      limitReached: 'limite atingido',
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
      durationDays: '{days}d {hours}h',
      durationHours: '{hours}h {minutes}m',
      durationMinutes: '{minutes}m',
      cycleColumn: 'Ciclo',
      chooseProvider: 'Escolha um provedor',
      searchProviders: 'Buscar provedores',
      noProviders: 'Nenhum provedor encontrado',
      clearSearch: 'Limpar busca',
      openSettings: 'Abrir configurações',
      openSettingsFailed: 'As configurações estão indisponíveis no momento.',
      settingsTitle: 'Configurações de uso e consumo',
      settingsIntro: 'Configurações do painel e da leitura do provedor. As mudanças valem ao salvar.',
      settingsCategories: 'Categorias das configurações',
      settingsGeneral: 'Geral',
      settingsRemote: 'Remoto',
      settingsOptions: 'Opções',
      settingsRemoteOptions: 'Leitura remota',
      settingsPanelOptions: 'Painéis visíveis',
      panelWindows: 'Janelas de cota',
      panelWindowsHint: 'Os cartões de cota de 5 horas, semana e ciclo.',
      panelPeriods: 'Totais por período',
      panelPeriodsHint: 'Os cartões de hoje, últimos 7 dias, ciclo e tudo.',
      panelPurchased: 'Crédito comprado',
      panelPurchasedHint: 'O saldo de crédito comprado e quanto do ciclo ele pagou.',
      panelMoat: 'Assinatura MOAT',
      panelMoatHint: 'A economia estimada da assinatura contra a tarifa de lista.',
      panelDaily: 'Série de 30 dias',
      panelDailyHint: 'O gráfico de barras e o detalhe do dia selecionado.',
      panelModels: 'Tabela de modelos',
      panelModelsHint: 'A quebra por modelo e as abas de período.',
      panelCycles: 'Histórico de ciclos',
      panelCyclesHint: 'O histórico de ciclos guardado por este plugin.',
      panelsAllHidden: 'Todos os painéis estão ocultos. Abra as configurações para mostrá-los de novo.',
      panelsNoData: 'Nenhum painel visível tem dados para esta conta.',
      settingsYamlOnly: 'Contas, dataDir, remote.credential e remote.baseURL são editados só no YAML do bundle e ficam fora deste formulário.',
      settingTimeZone: 'Fuso horário',
      settingTimeZoneHint: 'Fuso horário dos blocos de dia, semana e mês, por exemplo America/Sao_Paulo.',
      settingRefreshSeconds: 'Intervalo de atualização (segundos)',
      settingRefreshSecondsHint: 'De quanto em quanto tempo o painel recarrega, de 10 a 3600 segundos.',
      settingRemoteEnabled: 'Ler da API do provedor',
      settingRemoteEnabledHint: 'Busca a cota e o resumo oficiais no provedor. Desligar deixa só a medição local.',
      settingRemoteTimeout: 'Tempo limite da requisição (ms)',
      settingRemoteTimeoutHint: 'Prazo de cada leitura remota, de 1000 a 30000 ms.',
      settingRemoteCacheSeconds: 'Validade do cache (segundos)',
      settingRemoteCacheSecondsHint: 'Por quanto tempo uma leitura remota é reaproveitada, de 10 a 600 segundos.',
      settingRemoteCreditsHistory: 'Guardar histórico de créditos',
      settingRemoteCreditsHistoryHint: 'Guarda uma entrada por ciclo do provedor em credits.json, porque a API do provedor não tem rota de histórico.',
      settingRemoteCyclesKept: 'Ciclos guardados por conta',
      settingRemoteCyclesKeptHint: 'Quantos ciclos passados são guardados por conta, de 1 a 120.',
      settingsSave: 'Salvar',
      settingsSaving: 'Salvando…',
      settingsSaved: 'Salvo',
      settingsSaveFailed: 'O Host não aceitou a mudança.',
      settingsRestore: 'Restaurar',
      settingsLoading: 'Carregando as configurações…',
      settingsUnavailable: 'As configurações estão indisponíveis: o serviço de configuração não está rodando ou este namespace não é servido.',
      settingsReadOnly: 'A configuração do Host está como somente leitura.',
      settingsInvalid: 'Confira os valores: os números precisam ficar dentro das faixas e o fuso horário não pode ficar vazio.',
      settingsDirty: 'Mudanças não salvas',
    };

    const es = {
      panel: 'Consumo',
      title: 'Uso y gasto',
      subtitle: 'Tokens medidos por el harness, cuota del proveedor cuando el proveedor la expone.',
      refresh: 'Actualizar',
      updated: 'actualizado hace {value}',
      loading: 'Cargando el consumo',
      indexing: 'indexando {done} de {total} sesiones',
      plan: 'Plan',
      cycle: 'ciclo {start} a {end}',
      fiveHour: 'Ventana de 5 h',
      weekly: 'Semana',
      monthly: 'Ciclo',
      of: 'de',
      resetsIn: 'se reinicia en {value}',
      resetsSoon: 'esperando la próxima petición',
      noCap: 'sin límite configurado',
      provider: 'Proveedor',
      estimate: 'estimación',
      stale: 'proveedor (desactualizado)',
      local: 'solo local',
      today: 'Hoy',
      last7: 'Últimos 7 días',
      all: 'Todo',
      requests: 'peticiones',
      tokens: 'tokens',
      input: 'Entrada',
      output: 'Salida',
      cache: 'Lectura de caché',
      cost: 'Coste',
      calls: 'Llamadas',
      share: 'Porcentaje',
      model: 'Modelo',
      period: 'Periodo',
      daySeries: 'Últimos 30 días',
      daySeriesHint: 'Estimación local por día. Los medidores de arriba son las cifras del proveedor.',
      noUsage: 'Todavía no hay uso registrado. Usa un modelo y vuelve.',
      noLocalUsage: 'Todavía no hay llamadas registradas a través de DSH. Los medidores de arriba vienen del proveedor.',
      noModels: 'Sin uso en este periodo.',
      errorTitle: 'No se pudo leer el consumo',
      errorRetry: 'Reintentar',
      errorHttp: 'HTTP {status}',
      unreachable: 'El Host no respondió.',
      reconciliation: 'Hoy: proveedor {provider}, estimación local {local}',
      unpriced: 'Sin precio',
      footerProvider:
        'La cuota y el gasto vienen de la API de la cuenta que usa el propio CLI del proveedor. El desglose por modelo es una estimación local a partir de los tokens exactos.',
      footerQuota:
        'La cuota en porcentaje viene del proveedor. Los valores en dólares y el desglose por modelo son estimaciones locales a partir de los tokens exactos.',
      footerLocal:
        'La lectura del proveedor está desactivada o no está disponible. Todo lo de abajo es una estimación local a partir de los tokens exactos.',
      footerAlpha:
        'La ruta de cuota del proveedor es interna de su CLI y puede cambiar sin aviso.',
      privacy: 'Solo cifras agregadas. Ningún prompt, título o ruta de archivo sale del Host.',
      statusOk: 'datos del proveedor',
      statusStale: 'datos del proveedor desactualizados',
      statusError: 'estimación local',
      statusDisabled: 'solo local',
      scanning: 'Leyendo los registros de sesión',
      errors: '{value} sesiones no se pudieron leer',
      credits: 'Crédito restante',
      purchased: 'Comprados',
      purchasedLabel: 'comprado',
      free: 'gratuito',
      unknownModel: 'modelo sin precio',
      daySelected: 'Día seleccionado',
      dayClear: 'Ver el periodo',
      dayShare: '{value} de la serie',
      dayPosition: 'día {index} de {total}',
      dayModels: '{value} de {total} modelos',
      callsCount: '{value} llamadas',
      dayMostExpensive: 'Modelo más caro',
      dayNoModels: 'Sin uso en este día.',
      dayAria: '{date}, {value}',
      dayTableHint: 'Modelos usados solo este día',
      noteRemoteError: 'La lectura oficial no está disponible: la cuota mostrada es el último valor conocido o la estimación local.',
      noteRemoteStale: 'La lectura oficial falló; las cifras de cuota pueden estar desactualizadas.',
      noteRemoteDisabled: 'La lectura oficial está desactivada en la configuración; solo está disponible la medición local.',
      noteUnpriced: 'Sin precio en el perfil: {models}. Los tokens cuentan, el coste no.',
      noteScanError: 'El escaneo de registros falló; el desglose por modelo puede estar incompleto.',
      noteScanErrors: '{value} sesiones no se pudieron leer.',
      notePurchasedFromSummary: 'El crédito comprado pagó parte de este ciclo. El proveedor no tiene lista de compras, así que esto es el gasto, no las recargas.',
      notePurchasedFromBalance: 'Solo está disponible el saldo comprado; el proveedor no dijo cuánto usó el ciclo de él.',
      purchasedHint: 'Crédito comprado bajo demanda, separado del cupo del plan.',
      used: 'usado',
      remaining: '{value} restante',
      limitReached: 'límite atingido',
      purchasedTitle: 'Crédito comprado',
      purchasedLeft: 'restante',
      purchasedRemaining: 'Saldo',
      purchasedSpent: 'Usado en el ciclo',
      purchasedNone: 'Sin uso en este ciclo',
      purchasedShare: '{value} del gasto del ciclo',
      moatSaved: 'ahorro estimado frente al precio de lista',
      moatApplied: 'aplicado',
      moatEstimate: 'estimación',
      moatEstimateHint: 'Estimación local: las mismas llamadas con ambas tarifas publicadas. El proveedor no tiene ruta para lo que ahorró la membresía.',
      moatAppliedHint: 'El gasto del plan coincide con el precio de miembro, así que la facturación usa esa tarifa.',
      moatCalls: '{value} llamadas',
      moatNoCalls: 'ningún modelo de la membresía en este ciclo',
      moatListPrice: 'Con el precio de lista',
      moatMemberPrice: 'Con el precio de miembro',
      moatSubscription: 'Suscripción de {value} al mes',
      cycles: 'Ciclos',
      cyclesHint: 'Guardado por este plugin. El proveedor no tiene ruta de estado de cuenta.',
      cycleClosed: 'cerrado',
      balance: 'Restante comprado',
      durationDays: '{days} d {hours} h',
      durationHours: '{hours} h {minutes} min',
      durationMinutes: '{minutes} min',
      cycleColumn: 'Ciclo',
      chooseProvider: 'Elegir un proveedor',
      searchProviders: 'Buscar proveedores',
      noProviders: 'No se encontraron proveedores',
      clearSearch: 'Borrar búsqueda',
      openSettings: 'Abrir ajustes',
      openSettingsFailed: 'Los ajustes no están disponibles en este momento.',
      settingsTitle: 'Ajustes de uso y gasto',
      settingsIntro: 'Ajustes del panel y de la lectura del proveedor. Los cambios se aplican al guardar.',
      settingsCategories: 'Categorías de ajustes',
      settingsGeneral: 'General',
      settingsRemote: 'Remoto',
      settingsOptions: 'Opciones',
      settingsRemoteOptions: 'Lectura remota',
      settingsPanelOptions: 'Paneles visibles',
      panelWindows: 'Ventanas de cuota',
      panelWindowsHint: 'Las tarjetas de cuota de 5 horas, semana y ciclo.',
      panelPeriods: 'Totales por período',
      panelPeriodsHint: 'Las tarjetas de hoy, últimos 7 días, ciclo y todo.',
      panelPurchased: 'Crédito comprado',
      panelPurchasedHint: 'El saldo de crédito comprado y cuánto del ciclo pagó.',
      panelMoat: 'Membresía MOAT',
      panelMoatHint: 'El ahorro estimado de la membresía frente al precio de lista.',
      panelDaily: 'Serie de 30 días',
      panelDailyHint: 'El gráfico de barras y el detalle del día seleccionado.',
      panelModels: 'Tabla de modelos',
      panelModelsHint: 'El desglose por modelo y las pestañas de periodo.',
      panelCycles: 'Historial de ciclos',
      panelCyclesHint: 'El historial de ciclos guardado por este plugin.',
      panelsAllHidden: 'Todos los paneles están ocultos. Abre los ajustes para mostrarlos de nuevo.',
      panelsNoData: 'Ningún panel visible tiene datos para esta cuenta.',
      settingsYamlOnly: 'Las cuentas, dataDir, remote.credential y remote.baseURL se editan solo en el YAML del bundle y quedan fuera de este formulario.',
      settingTimeZone: 'Zona horaria',
      settingTimeZoneHint: 'Zona horaria para los bloques de día, semana y mes, por ejemplo America/Sao_Paulo.',
      settingRefreshSeconds: 'Intervalo de actualización (segundos)',
      settingRefreshSecondsHint: 'Cada cuánto recarga el panel, de 10 a 3600 segundos.',
      settingRemoteEnabled: 'Leer de la API del proveedor',
      settingRemoteEnabledHint: 'Obtiene la cuota y el resumen oficiales del proveedor. Desactivarlo deja solo la medición local.',
      settingRemoteTimeout: 'Tiempo de espera de la petición (ms)',
      settingRemoteTimeoutHint: 'Límite de cada lectura remota, de 1000 a 30000 ms.',
      settingRemoteCacheSeconds: 'Duración de la caché (segundos)',
      settingRemoteCacheSecondsHint: 'Cuánto tiempo se reutiliza una lectura remota, de 10 a 600 segundos.',
      settingRemoteCreditsHistory: 'Guardar historial de créditos',
      settingRemoteCreditsHistoryHint: 'Guarda una entrada por ciclo del proveedor en credits.json, porque la API del proveedor no tiene ruta de historial.',
      settingRemoteCyclesKept: 'Ciclos guardados por cuenta',
      settingRemoteCyclesKeptHint: 'Cuántos ciclos pasados se guardan por cuenta, de 1 a 120.',
      settingsSave: 'Guardar',
      settingsSaving: 'Guardando…',
      settingsSaved: 'Guardado',
      settingsSaveFailed: 'El Host no aceptó el cambio.',
      settingsRestore: 'Restaurar',
      settingsLoading: 'Cargando los ajustes…',
      settingsUnavailable: 'Los ajustes no están disponibles: el servicio de configuración no está funcionando o este namespace no se sirve.',
      settingsReadOnly: 'La configuración del Host es de solo lectura.',
      settingsInvalid: 'Revisa los valores: los números deben quedar dentro de sus rangos y la zona horaria no puede estar vacía.',
      settingsDirty: 'Cambios sin guardar',
    };

    const zh = {
      panel: '用量',
      title: '用量与花费',
      subtitle: '由 harness 精确测量的词元数，以及提供商公开时的配额。',
      refresh: '刷新',
      updated: '{value}前更新',
      loading: '正在加载用量',
      indexing: '正在索引第 {done}/{total} 个会话',
      plan: '套餐',
      cycle: '周期 {start} 至 {end}',
      fiveHour: '5 小时窗口',
      weekly: '周',
      monthly: '周期',
      of: '/',
      resetsIn: '{value}后重置',
      resetsSoon: '等待下一次请求',
      noCap: '未配置上限',
      provider: '提供商',
      estimate: '估算',
      stale: '提供商数据（已过期）',
      local: '仅本地',
      today: '今天',
      last7: '最近 7 天',
      all: '全部时间',
      requests: '请求',
      tokens: '词元',
      input: '输入',
      output: '输出',
      cache: '缓存读取',
      cost: '费用',
      calls: '调用',
      share: '占比',
      model: '模型',
      period: '周期',
      daySeries: '最近 30 天',
      daySeriesHint: '每日本地估算。上方仪表为提供商数据。',
      noUsage: '尚无用量记录。使用模型后再回来查看。',
      noLocalUsage: '尚未记录通过 DSH 的调用。上方指标来自提供商。',
      noModels: '此周期内没有用量。',
      errorTitle: '无法读取用量',
      errorRetry: '重试',
      errorHttp: 'HTTP {status}',
      unreachable: 'Host 未响应。',
      reconciliation: '今天：提供商 {provider}，本地估算 {local}',
      unpriced: '无价格',
      footerProvider:
        '配额与花费来自提供商 CLI 自身调用的账户 API。按模型的分项是根据精确词元数得出的本地估算。',
      footerQuota:
        '百分比配额来自提供商。美元金额和按模型的分项是根据精确词元数得出的本地估算。',
      footerLocal:
        '提供商读取已关闭或不可用。以下全部为根据精确词元数得出的本地估算。',
      footerAlpha:
        '提供商配额接口属于其 CLI 内部，可能随时变更。',
      privacy: '只包含汇总数字。任何提示词、标题或文件路径都不会离开 Host。',
      statusOk: '提供商数据',
      statusStale: '提供商数据已过期',
      statusError: '本地估算',
      statusDisabled: '仅本地',
      scanning: '正在读取会话日志',
      errors: '{value} 个会话无法读取',
      credits: '剩余额度',
      purchased: '已购额度',
      purchasedLabel: '已购',
      free: '免费',
      unknownModel: '无价格模型',
      daySelected: '已选日期',
      dayClear: '显示周期',
      dayShare: '占序列的 {value}',
      dayPosition: '第 {index} 天，共 {total} 天',
      dayModels: '{value}/{total} 个模型',
      callsCount: '{value} 次调用',
      dayMostExpensive: '费用最高的模型',
      dayNoModels: '这一天没有用量。',
      dayAria: '{date}，{value}',
      dayTableHint: '仅在这一天使用的模型',
      noteRemoteError: '官方读取不可用：显示的配额为最后一次已知值或本地估算。',
      noteRemoteStale: '官方读取失败；配额数字可能已过期。',
      noteRemoteDisabled: '配置中已关闭官方读取；仅有本地测量可用。',
      noteUnpriced: '配置中没有价格：{models}。词元计入，费用不计入。',
      noteScanError: '日志扫描失败；按模型的分项可能不完整。',
      noteScanErrors: '{value} 个会话无法读取。',
      notePurchasedFromSummary: '已购额度支付了本周期的一部分。提供商没有购买记录接口，所以这里显示的是花费，而不是充值记录。',
      notePurchasedFromBalance: '只有已购余额可用；提供商没有说明本周期用了多少。',
      purchasedHint: '按需购买的额度，独立于套餐额度池。',
      used: '已用',
      remaining: '剩余 {value}',
      limitReached: '已达到上限',
      purchasedTitle: '已购额度',
      purchasedLeft: '剩余',
      purchasedRemaining: '余额',
      purchasedSpent: '本周期已用',
      purchasedNone: '本周期未使用',
      purchasedShare: '占周期花费的 {value}',
      moatSaved: '相较标价的估算节省',
      moatApplied: '已生效',
      moatEstimate: '估算',
      moatEstimateHint: '本地估算：同样的调用分别按两种公开费率计算。提供商没有接口说明会员节省了多少。',
      moatAppliedHint: '套餐花费与会员价一致，因此正在按会员价计费。',
      moatCalls: '{value} 次调用',
      moatNoCalls: '本周期没有会员模型',
      moatListPrice: '按标价',
      moatMemberPrice: '按会员价',
      moatSubscription: '订阅每月 {value}',
      cycles: '历史周期',
      cyclesHint: '由本插件保存。提供商没有对账单接口。',
      cycleClosed: '已结束',
      balance: '剩余已购',
      durationDays: '{days}天 {hours}小时',
      durationHours: '{hours}小时 {minutes}分',
      durationMinutes: '{minutes}分钟',
      cycleColumn: '周期',
      chooseProvider: '选择提供商',
      searchProviders: '搜索提供商',
      noProviders: '没有匹配的提供商',
      clearSearch: '清除搜索',
      openSettings: '打开设置',
      openSettingsFailed: '设置暂时不可用。',
      settingsTitle: '用量设置',
      settingsIntro: '面板与提供商读取的设置。保存后生效。',
      settingsCategories: '设置分类',
      settingsGeneral: '常规',
      settingsRemote: '远程',
      settingsOptions: '选项',
      settingsRemoteOptions: '远程读取',
      settingsPanelOptions: '可见面板',
      panelWindows: '配额窗口',
      panelWindowsHint: '5 小时、每周和周期配额卡片。',
      panelPeriods: '周期合计',
      panelPeriodsHint: '今天、最近 7 天、周期和全部卡片。',
      panelPurchased: '按需额度',
      panelPurchasedHint: '购买的额度余额及其在本周期支付的比例。',
      panelMoat: 'MOAT 会员',
      panelMoatHint: '相对于标价的会员节省估算。',
      panelDaily: '30 天走势',
      panelDailyHint: '柱状图和选中日期的明细。',
      panelModels: '模型明细',
      panelModelsHint: '按模型的明细和周期选项卡。',
      panelCycles: '周期历史',
      panelCyclesHint: '此插件保留的周期历史。',
      panelsAllHidden: '所有面板均已隐藏。打开设置重新显示。',
      panelsNoData: '当前没有可见面板包含此账户的数据。',
      settingsYamlOnly: '账户、dataDir、remote.credential 和 remote.baseURL 只能在 bundle 的 YAML 中编辑，不在此表单中。',
      settingTimeZone: '时区',
      settingTimeZoneHint: '用于按日、周、月分组的时区，例如 America/Sao_Paulo。',
      settingRefreshSeconds: '刷新间隔（秒）',
      settingRefreshSecondsHint: '面板重新加载的频率，10 到 3600 秒。',
      settingRemoteEnabled: '从提供商 API 读取',
      settingRemoteEnabledHint: '从提供商获取官方配额与汇总。关闭后仅保留本地测量。',
      settingRemoteTimeout: '请求超时（毫秒）',
      settingRemoteTimeoutHint: '每次远程读取的时限，1000 到 30000 毫秒。',
      settingRemoteCacheSeconds: '缓存时长（秒）',
      settingRemoteCacheSecondsHint: '远程读取结果可复用的时长，10 到 600 秒。',
      settingRemoteCreditsHistory: '保留额度历史',
      settingRemoteCreditsHistoryHint: '在 credits.json 中每个提供商周期保存一条记录，因为提供商 API 没有历史接口。',
      settingRemoteCyclesKept: '每个账户保留的周期数',
      settingRemoteCyclesKeptHint: '每个账户保存多少个历史周期，1 到 120。',
      settingsSave: '保存',
      settingsSaving: '正在保存…',
      settingsSaved: '已保存',
      settingsSaveFailed: 'Host 未接受此更改。',
      settingsRestore: '恢复',
      settingsLoading: '正在加载设置…',
      settingsUnavailable: '设置不可用：配置服务未运行，或此命名空间未被提供。',
      settingsReadOnly: 'Host 配置为只读。',
      settingsInvalid: '请检查数值：数字必须在范围内，时区不能为空。',
      settingsDirty: '有未保存的更改',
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
      settingsRoot: { display: 'grid', gap: 14, padding: '4px 0 24px', maxWidth: 760 },
      settingsHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
      settingsTitle: { margin: 0, fontSize: 15, lineHeight: 1.3, fontWeight: 600 },
      settingsIntro: { margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)', maxWidth: '78ch' },
      settingsActions: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      settingsStatus: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' },
      settingsError: { margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--dsw-alias-state-error-primary)' },
      settingsPanel: { display: 'grid', gap: 14, paddingTop: 4 },
      settingsSubsection: { margin: '6px 0 0', fontSize: 13, lineHeight: 1.4, fontWeight: 600 },
      settingsField: { display: 'grid', gap: 4 },
      settingsLabel: { fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)' },
      settingsHint: { margin: 0, fontSize: 11.5, lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)' },
      settingsNote: { margin: 0, fontSize: 11.5, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      settingsFooter: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid var(--dsw-alias-border-l1)' },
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

    /** The provider the panel was last showing; empty means "first account". */
    const ACCOUNT_KEY = 'token-usage:account';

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

    /**
     * Open the bundle settings page through the plugin manager and scroll the
     * marked settings root into view. Adapted from the dsh-plugin-standards
     * open-plugin-settings asset for this lazy-CJS factory.
     *
     * @param {object} ctx
     * @param {string} packageName
     * @param {object} [options]
     * @returns {boolean}
     */
    function openPluginSettings(ctx, packageName, options) {
      try {
        const navigation = ctx && typeof ctx.get === 'function' ? ctx.get('pluginNavigation') : undefined;
        if (navigation === undefined || navigation === null || typeof navigation.openBundle !== 'function') return false;
        const result = navigation.openBundle(packageName);
        if (result === false) return false;
        const documentRef = (options && options.document) ?? (typeof document === 'undefined' ? undefined : document);
        const timeoutMs = options && Number.isFinite(options.timeoutMs) ? options.timeoutMs : 3000;
        scrollToSettings(documentRef, timeoutMs);
        return true;
      } catch {
        return false;
      }
    }

    /** @param {Document|undefined} documentRef @param {number} timeoutMs */
    function scrollToSettings(documentRef, timeoutMs) {
      if (documentRef === undefined || documentRef === null) return;
      const started = Date.now();
      const step = () => {
        const element = documentRef.querySelector('[data-plugin-settings]');
        if (element !== null) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (Date.now() - started < timeoutMs) setTimeout(step, 150);
      };
      setTimeout(step, 200);
    }

    /** @param {object} ctx @returns {object|undefined} */
    function resolveConfigForm(ctx) {
      try {
        const service = ctx && typeof ctx.get === 'function' ? ctx.get('configForms') : undefined;
        return service && typeof service.get === 'function' ? service.get(CONFIG_NAMESPACE) : undefined;
      } catch {
        return undefined;
      }
    }

    /** @param {object} ctx @returns {string} */
    function activeLocaleOf(ctx) {
      try {
        const active = ctx?.locale?.getLocale?.()?.active;
        return typeof active === 'string' && active.length > 0 ? active : 'en';
      } catch {
        return 'en';
      }
    }

    /** @param {unknown} value @returns {string} */
    function normalizeSearch(value) {
      return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase();
    }

    /** @param {Array<{label:string}>} options @param {string} query */
    function filterOptions(options, query) {
      const needle = normalizeSearch(query);
      if (needle === '') return options;
      return options.filter((option) => normalizeSearch(option.label).includes(needle));
    }

    const searchSelectFieldStyle = { display: 'flex', flexDirection: 'column', gap: 4 };
    const searchSelectLabelStyle = { fontSize: 12.5, color: 'var(--dsw-alias-label-secondary)' };
    const searchSelectTriggerStyle = {
      minWidth: 140,
      width: '100%',
      minHeight: 32,
      padding: '6px 10px',
      justifyContent: 'flex-start',
      textAlign: 'left',
      color: 'var(--dsw-alias-label-primary)',
      background: 'var(--dsw-alias-bg-layer-1)',
      border: '1px solid var(--dsw-alias-border-l4)',
      borderRadius: 'var(--dsw-radius-md)',
      cursor: 'pointer',
    };

    /**
     * Searchable single select adapted from the dsh-plugin-standards
     * assets/searchable-select.js for this lazy-CJS factory. The Menu atom owns
     * the anchored list, search field, keyboard walk and focus return.
     */
    function createSearchableSelect({ React, Menu, Button }) {
      const h = React.createElement;

      function SearchableSelect({
        label,
        value,
        options,
        onChange,
        placeholder,
        searchLabel,
        emptyMessage,
        clearLabel,
        disabled = false,
        portal = false,
      }) {
        const [open, setOpen] = React.useState(false);
        const [query, setQuery] = React.useState('');
        const selected = options.find((option) => option.value === value);
        const visible = filterOptions(options, query);
        const items = visible.map((option) => ({
          id: String(option.value),
          label: option.label,
          disabled: option.disabled === true,
        }));

        function close() {
          setOpen(false);
          setQuery('');
        }

        const anchor = h(
          Button,
          {
            variant: 'outline',
            size: 'sm',
            'aria-label': label,
            'aria-haspopup': 'menu',
            'aria-expanded': open,
            disabled,
            onClick: () => {
              if (open) close();
              else {
                setQuery('');
                setOpen(true);
              }
            },
            style: searchSelectTriggerStyle,
          },
          selected === undefined ? placeholder : selected.label,
        );

        return h(
          'div',
          { style: searchSelectFieldStyle, 'data-searchable-select': true },
          h('span', { style: searchSelectLabelStyle }, label),
          h(Menu, {
            open,
            anchor,
            items,
            selectedId: selected === undefined ? undefined : String(selected.value),
            onSelect: (id) => {
              const next = options.find((option) => String(option.value) === id);
              if (next !== undefined) onChange(next.value);
              close();
            },
            onClose: close,
            search: {
              label: searchLabel,
              value: query,
              onChange: setQuery,
              clearLabel,
              emptyMessage,
            },
            maxVisibleRows: 10,
            portal,
            align: 'start',
            side: 'bottom',
          }),
        );
      }

      return SearchableSelect;
    }

    const SearchableSelect = createSearchableSelect({ React, Menu, Button });

    const SETTINGS_TABS = [
      { value: 'general', id: 'token-usage-settings-tab-general', panelId: 'token-usage-settings-panel-general' },
      { value: 'remote', id: 'token-usage-settings-tab-remote', panelId: 'token-usage-settings-panel-remote' },
      { value: 'options', id: 'token-usage-settings-tab-options', panelId: 'token-usage-settings-panel-options' },
    ];

    /** @param {unknown} value */
    function panelVisibilityFromPanels(panels) {
      const source = panels !== null && typeof panels === 'object' ? panels : {};
      const visibility = {};
      for (const id of PANEL_IDS) visibility[id] = source[id] !== false;
      return visibility;
    }

    /** @param {unknown} value */
    function panelVisibilityFromValue(value) {
      const section = value !== null && typeof value === 'object' ? value : {};
      return panelVisibilityFromPanels(section.panels);
    }

    /** @param {unknown} value */
    function settingsDraftFromValue(value) {
      const section = value !== null && typeof value === 'object' ? value : {};
      const remote = section.remote !== null && typeof section.remote === 'object' ? section.remote : {};
      return {
        timeZone: typeof section.timeZone === 'string' ? section.timeZone : '',
        refreshSeconds: typeof section.refreshSeconds === 'number' ? String(section.refreshSeconds) : '',
        remoteEnabled: remote.enabled !== false,
        remoteTimeoutMs: typeof remote.timeoutMs === 'number' ? String(remote.timeoutMs) : '',
        remoteCacheSeconds: typeof remote.cacheSeconds === 'number' ? String(remote.cacheSeconds) : '',
        remoteCreditsHistory: remote.creditsHistory !== false,
        remoteCyclesKept: typeof remote.cyclesKept === 'number' ? String(remote.cyclesKept) : '',
        panels: panelVisibilityFromValue(section),
      };
    }

    /** @param {string} text @param {number} min @param {number} max @returns {number|undefined} */
    function parseSettingNumber(text, min, max) {
      const trimmed = String(text ?? '').trim();
      if (trimmed === '') return undefined;
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed) || parsed < min || parsed > max) return undefined;
      return parsed;
    }

    /** @param {object} draft */
    function settingsDraftValid(draft) {
      return (
        draft.timeZone.trim().length > 0 &&
        parseSettingNumber(draft.refreshSeconds, 10, 3600) !== undefined &&
        parseSettingNumber(draft.remoteTimeoutMs, 1000, 30000) !== undefined &&
        parseSettingNumber(draft.remoteCacheSeconds, 10, 600) !== undefined &&
        parseSettingNumber(draft.remoteCyclesKept, 1, 120) !== undefined
      );
    }

    /** @param {object} a @param {object} b */
    function settingsDraftEqual(a, b) {
      return (
        a.timeZone === b.timeZone &&
        a.refreshSeconds === b.refreshSeconds &&
        a.remoteEnabled === b.remoteEnabled &&
        a.remoteTimeoutMs === b.remoteTimeoutMs &&
        a.remoteCacheSeconds === b.remoteCacheSeconds &&
        a.remoteCreditsHistory === b.remoteCreditsHistory &&
        a.remoteCyclesKept === b.remoteCyclesKept &&
        PANEL_IDS.every((id) => (a.panels[id] !== false) === (b.panels[id] !== false))
      );
    }

    /** @param {object} draft @param {object} current */
    function buildSettingsOps(draft, current) {
      const section = current !== null && typeof current === 'object' ? current : {};
      const remote = section.remote !== null && typeof section.remote === 'object' ? section.remote : {};
      const ops = [];
      const timeZone = draft.timeZone.trim();
      if (timeZone !== (typeof section.timeZone === 'string' ? section.timeZone : '')) {
        ops.push({ op: 'set', path: ['timeZone'], value: timeZone });
      }
      const refreshSeconds = parseSettingNumber(draft.refreshSeconds, 10, 3600);
      if (refreshSeconds !== undefined && refreshSeconds !== section.refreshSeconds) {
        ops.push({ op: 'set', path: ['refreshSeconds'], value: refreshSeconds });
      }
      if (draft.remoteEnabled !== (remote.enabled !== false)) {
        ops.push({ op: 'set', path: ['remote', 'enabled'], value: draft.remoteEnabled });
      }
      const timeoutMs = parseSettingNumber(draft.remoteTimeoutMs, 1000, 30000);
      if (timeoutMs !== undefined && timeoutMs !== (remote.timeoutMs !== undefined ? remote.timeoutMs : 8000)) {
        ops.push({ op: 'set', path: ['remote', 'timeoutMs'], value: timeoutMs });
      }
      const cacheSeconds = parseSettingNumber(draft.remoteCacheSeconds, 10, 600);
      if (cacheSeconds !== undefined && cacheSeconds !== (remote.cacheSeconds !== undefined ? remote.cacheSeconds : 60)) {
        ops.push({ op: 'set', path: ['remote', 'cacheSeconds'], value: cacheSeconds });
      }
      if (draft.remoteCreditsHistory !== (remote.creditsHistory !== false)) {
        ops.push({ op: 'set', path: ['remote', 'creditsHistory'], value: draft.remoteCreditsHistory });
      }
      const cyclesKept = parseSettingNumber(draft.remoteCyclesKept, 1, 120);
      if (cyclesKept !== undefined && cyclesKept !== (remote.cyclesKept !== undefined ? remote.cyclesKept : 24)) {
        ops.push({ op: 'set', path: ['remote', 'cyclesKept'], value: cyclesKept });
      }
      const panels = section.panels !== null && typeof section.panels === 'object' ? section.panels : {};
      for (const id of PANEL_IDS) {
        const value = draft.panels[id] !== false;
        if (value !== (panels[id] !== false)) {
          ops.push({ op: 'set', path: ['panels', id], value });
        }
      }
      return ops;
    }

    /**
     * Bundle settings page: General, Remote and Options tabs, staged edits with
     * an explicit Save and Restore. The account list, dataDir, remote.credential
     * and remote.baseURL stay YAML-only and are never written from here.
     */
    function PluginSettings(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key;
      const getConfigForm =
        typeof props.getConfigForm === 'function'
          ? props.getConfigForm
          : props.ctx && typeof props.ctx.get === 'function'
            ? () => resolveConfigForm(props.ctx)
            : () => undefined;
      const rawForm = getConfigForm();
      const form =
        rawForm && typeof rawForm.getSnapshot === 'function' && typeof rawForm.mutate === 'function'
          ? rawForm
          : null;
      const initialSnapshot = form !== null ? form.getSnapshot() : null;
      const [snapshot, setSnapshot] = React.useState(initialSnapshot);
      const [tab, setTab] = React.useState('general');
      const [draft, setDraft] = React.useState(() =>
        initialSnapshot !== null && initialSnapshot.status === 'ready' ? settingsDraftFromValue(initialSnapshot.value) : null,
      );
      const [baselineRevision, setBaselineRevision] = React.useState(() =>
        initialSnapshot !== null ? initialSnapshot.revision : undefined,
      );
      const [saving, setSaving] = React.useState(false);
      const [message, setMessage] = React.useState(null);

      React.useEffect(() => {
        if (form === null || typeof form.subscribe !== 'function') return undefined;
        const sync = () => {
          const next = form.getSnapshot();
          setSnapshot(next);
          if (next.status === 'ready' && next.value !== undefined) {
            setDraft((current) => (current === null ? settingsDraftFromValue(next.value) : current));
            setBaselineRevision((current) => (current === undefined ? next.revision : current));
          }
        };
        sync();
        return form.subscribe(sync);
      }, [form]);

      const root = (children) =>
        h('div', { 'data-plugin-settings': true, style: styles.settingsRoot }, children);
      const header = (subtitle) =>
        h(
          'div',
          { style: styles.settingsHeader },
          h(
            'div',
            null,
            h('h2', { style: styles.settingsTitle }, t('settingsTitle')),
            h('p', { style: styles.settingsIntro }, subtitle),
          ),
        );

      if (form === null) {
        return root([
          header(t('settingsIntro')),
          h('p', { role: 'status', style: styles.settingsNote }, t('settingsUnavailable')),
        ]);
      }
      if (snapshot === null || snapshot.status === 'loading') {
        return root([
          header(t('settingsIntro')),
          h('p', { role: 'status', style: styles.settingsNote }, t('settingsLoading')),
        ]);
      }
      if (snapshot.status !== 'ready' || snapshot.value === undefined || draft === null) {
        return root([
          header(t('settingsIntro')),
          h('p', { role: 'status', style: styles.settingsNote }, t('settingsUnavailable')),
        ]);
      }

      const seed = settingsDraftFromValue(snapshot.value);
      const dirty = !settingsDraftEqual(draft, seed);
      const valid = settingsDraftValid(draft);
      const writable = snapshot.writable !== false;
      const disabled = saving || !writable;
      const activeTab = SETTINGS_TABS.find((item) => item.value === tab) ?? SETTINGS_TABS[0];
      const tabItems = [
        { value: 'general', label: t('settingsGeneral'), id: SETTINGS_TABS[0].id, panelId: SETTINGS_TABS[0].panelId },
        { value: 'remote', label: t('settingsRemote'), id: SETTINGS_TABS[1].id, panelId: SETTINGS_TABS[1].panelId },
        { value: 'options', label: t('settingsOptions'), id: SETTINGS_TABS[2].id, panelId: SETTINGS_TABS[2].panelId },
      ];

      const updateDraft = (field, value) => {
        setMessage(null);
        setDraft((current) => (current === null ? current : { ...current, [field]: value }));
      };

      const updatePanel = (id, value) => {
        setMessage(null);
        setDraft((current) =>
          current === null ? current : { ...current, panels: { ...current.panels, [id]: value } },
        );
      };

      const restore = () => {
        const current = form.getSnapshot();
        if (current !== null && current !== undefined && current.status === 'ready') {
          setSnapshot(current);
          setDraft(settingsDraftFromValue(current.value));
          setBaselineRevision(current.revision);
        }
        setMessage(null);
      };

      const save = async () => {
        if (saving || !writable || !valid || !dirty) return;
        const current = form.getSnapshot();
        const section = current !== null && current !== undefined ? current.value : snapshot.value;
        const ops = buildSettingsOps(draft, section);
        if (ops.length === 0) return;
        const expectedRevision = baselineRevision !== undefined ? baselineRevision : current?.revision ?? snapshot.revision;
        setSaving(true);
        setMessage(null);
        try {
          const accepted = await form.mutate(ops, expectedRevision);
          if (!accepted) {
            setMessage('saveFailed');
            return;
          }
          const next = form.getSnapshot();
          if (next !== null && next !== undefined && next.status === 'ready' && next.value !== undefined) {
            setSnapshot(next);
            setDraft(settingsDraftFromValue(next.value));
            setBaselineRevision(next.revision);
          }
          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            try {
              window.dispatchEvent(new Event('token-usage:config-changed'));
            } catch {
              /* dispatch is best effort; the panel still reloads on its timer */
            }
          }
          setMessage('saved');
        } catch {
          setMessage('saveFailed');
        } finally {
          setSaving(false);
        }
      };

      const textField = (id, label, value, field, hint, type = 'text', min, max, step) =>
        h(
          'div',
          { style: styles.settingsField },
          h('label', { htmlFor: id, style: styles.settingsLabel }, label),
          h(Input, {
            id,
            type,
            value,
            disabled,
            ...(type === 'number' ? { min, max, step, inputMode: 'numeric' } : {}),
            onChange: (event) => updateDraft(field, event.target.value),
          }),
          h('p', { style: styles.settingsHint }, hint),
        );

      const switchField = (id, label, checked, field, hint) => {
        const hintId = `${id}-hint`;
        return h(
          'div',
          { style: styles.settingsField },
          h('span', { style: styles.settingsLabel }, label),
          h(Switch, {
            checked,
            label,
            disabled,
            describedBy: hintId,
            onChange: (next) => (typeof field === 'function' ? field(next) : updateDraft(field, next)),
          }),
          h('p', { id: hintId, style: styles.settingsHint }, hint),
        );
      };

      const generalPanel = h(
        'div',
        { role: 'tabpanel', id: activeTab.panelId, 'aria-labelledby': activeTab.id, style: styles.settingsPanel },
        textField(
          'token-usage-setting-time-zone',
          t('settingTimeZone'),
          draft.timeZone,
          'timeZone',
          t('settingTimeZoneHint'),
        ),
        textField(
          'token-usage-setting-refresh-seconds',
          t('settingRefreshSeconds'),
          draft.refreshSeconds,
          'refreshSeconds',
          t('settingRefreshSecondsHint'),
          'number',
          10,
          3600,
          1,
        ),
      );

      const remotePanel = h(
        'div',
        { role: 'tabpanel', id: activeTab.panelId, 'aria-labelledby': activeTab.id, style: styles.settingsPanel },
        textField(
          'token-usage-setting-remote-timeout',
          t('settingRemoteTimeout'),
          draft.remoteTimeoutMs,
          'remoteTimeoutMs',
          t('settingRemoteTimeoutHint'),
          'number',
          1000,
          30000,
          100,
        ),
        textField(
          'token-usage-setting-remote-cache',
          t('settingRemoteCacheSeconds'),
          draft.remoteCacheSeconds,
          'remoteCacheSeconds',
          t('settingRemoteCacheSecondsHint'),
          'number',
          10,
          600,
          1,
        ),
        textField(
          'token-usage-setting-cycles-kept',
          t('settingRemoteCyclesKept'),
          draft.remoteCyclesKept,
          'remoteCyclesKept',
          t('settingRemoteCyclesKeptHint'),
          'number',
          1,
          120,
          1,
        ),
      );

      const optionsPanel = h(
        'div',
        { role: 'tabpanel', id: activeTab.panelId, 'aria-labelledby': activeTab.id, style: styles.settingsPanel },
        h('h3', { style: styles.settingsSubsection }, t('settingsRemoteOptions')),
        switchField(
          'token-usage-setting-remote-enabled',
          t('settingRemoteEnabled'),
          draft.remoteEnabled,
          'remoteEnabled',
          t('settingRemoteEnabledHint'),
        ),
        switchField(
          'token-usage-setting-credits-history',
          t('settingRemoteCreditsHistory'),
          draft.remoteCreditsHistory,
          'remoteCreditsHistory',
          t('settingRemoteCreditsHistoryHint'),
        ),
        h('h3', { style: styles.settingsSubsection }, t('settingsPanelOptions')),
        PANEL_IDS.map((id) =>
          switchField(
            `token-usage-setting-panel-${id}`,
            t(PANEL_COPY[id].label),
            draft.panels[id] !== false,
            (next) => updatePanel(id, next),
            t(PANEL_COPY[id].hint),
          ),
        ),
      );

      return root([
        h(
          'div',
          { style: styles.settingsHeader },
          h(
            'div',
            null,
            h('h2', { style: styles.settingsTitle }, t('settingsTitle')),
            h('p', { style: styles.settingsIntro }, t('settingsIntro')),
          ),
          h(
            'div',
            { style: styles.settingsActions },
            message !== null
              ? h(
                  'span',
                  {
                    role: 'status',
                    style: message === 'saveFailed' ? styles.settingsError : styles.settingsStatus,
                  },
                  t(message === 'saved' ? 'settingsSaved' : 'settingsSaveFailed'),
                )
              : dirty
                ? h('span', { role: 'status', style: styles.settingsStatus }, t('settingsDirty'))
                : null,
            h(
              Button,
              {
                variant: 'outline',
                size: 'sm',
                'data-settings-restore': true,
                disabled: disabled || !dirty,
                onClick: restore,
              },
              t('settingsRestore'),
            ),
            h(
              Button,
              {
                variant: 'primary',
                size: 'sm',
                'data-settings-save': true,
                disabled: disabled || !dirty || !valid || saving,
                onClick: save,
              },
              saving ? t('settingsSaving') : t('settingsSave'),
            ),
          ),
        ),
        !writable ? h('p', { role: 'status', style: styles.settingsNote }, t('settingsReadOnly')) : null,
        h(SegmentedTabs, {
          items: tabItems,
          value: tab,
          onChange: setTab,
          label: t('settingsCategories'),
        }),
        !valid ? h('p', { role: 'alert', style: styles.settingsError }, t('settingsInvalid')) : null,
        tab === 'general' ? generalPanel : tab === 'remote' ? remotePanel : optionsPanel,
        h('p', { style: styles.settingsNote }, t('settingsYamlOnly')),
      ]);
    }

    function Panel(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key;
      const getLocale = typeof props.getLocale === 'function' ? props.getLocale : () => 'en';
      const openSettings = typeof props.openSettings === 'function' ? props.openSettings : () => false;
      const locale = String(getLocale() ?? 'en');
      const refreshSeconds = Number(props.refreshSeconds) > 0 ? Number(props.refreshSeconds) : 60;
      const [data, setData] = React.useState(() => (props.initialData !== undefined ? props.initialData : null));
      const [error, setError] = React.useState(null);
      const [loading, setLoading] = React.useState(() => props.initialData === undefined);
      const [period, setPeriod] = React.useState('cycle');
      const [selectedDay, setSelectedDay] = React.useState(null);
      const [tick, setTick] = React.useState(0);
      const [settingsUnavailable, setSettingsUnavailable] = React.useState(false);
      const narrow = useMediaQuery('(max-width: 700px)');
      const visibility = panelVisibilityFromPanels(data?.panels);
      const visible = (id) => visibility[id] !== false;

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
            if (!response.ok) {
              setError({ kind: 'http', status: response.status });
              return;
            }
            const payload = await response.json();
            setData(payload);
            setError(null);
          } catch (failure) {
            if (failure?.name === 'AbortError') return;
            setError({ kind: 'network' });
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
          if (typeof document !== 'undefined' && document.visibilityState === 'visible') load(controller.signal);
        };
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
        const clock = setInterval(() => setTick((value) => value + 1), 30_000);
        return () => {
          controller.abort();
          clearInterval(timer);
          clearInterval(clock);
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
        };
      }, [load, refreshSeconds]);

      React.useEffect(() => {
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined;
        let timer = null;
        const onConfig = () => {
          if (timer !== null) clearTimeout(timer);
          // liveConfig caches settings for a short window; read after it expires.
          timer = setTimeout(() => {
            timer = null;
            load();
          }, 650);
        };
        const onAccount = () => setChosen(readSavedAccount());
        window.addEventListener('token-usage:config-changed', onConfig);
        window.addEventListener('token-usage:account-changed', onAccount);
        return () => {
          if (timer !== null) clearTimeout(timer);
          window.removeEventListener('token-usage:config-changed', onConfig);
          window.removeEventListener('token-usage:account-changed', onAccount);
        };
      }, [load]);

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

      const numberLocale = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
      const usd = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
      const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });

      const money = (value) => (typeof value === 'number' && Number.isFinite(value) ? usd.format(value) : '—');
      const tokens = (value) => (typeof value === 'number' && Number.isFinite(value) ? compact.format(value) : '—');
      const exactTokens = (value) => (typeof value === 'number' && Number.isFinite(value) ? numberLocale.format(value) : '—');
      const percent = (value) => `${Math.round((value ?? 0) * 100)}%`;

      const ago = data?.remote?.fetchedAt ? Date.now() - data.remote.fetchedAt : null;
      const duration = (ms) => {
        if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
          return t('durationMinutes', { minutes: 0 });
        }
        const minutes = Math.floor(ms / 60_000);
        const days = Math.floor(minutes / 1440);
        const hours = Math.floor((minutes % 1440) / 60);
        if (days > 0) return t('durationDays', { days, hours });
        if (hours > 0) return t('durationHours', { hours, minutes: minutes % 60 });
        return t('durationMinutes', { minutes });
      };
      const day = (value) => {
        if (typeof value !== 'string' || value.length < 10) return '—';
        const parsed = Date.parse(`${value.slice(0, 10)}T12:00:00`);
        if (!Number.isFinite(parsed)) return '—';
        return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' }).format(parsed);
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
        value: item.id,
        label: item.displayName ?? item.id,
      }));
      const headerActions = h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'nowrap' } },
        h(
          Tooltip,
          { label: t('refresh'), side: 'bottom' },
          h(Button, {
            variant: 'ghost',
            'aria-label': t('refresh'),
            'data-refresh': true,
            disabled: loading,
            icon: h(IconRefreshOutlineRegular, { size: 18 }),
            onClick: () => {
              setLoading(true);
              load();
            },
          }),
        ),
        h(
          Tooltip,
          { label: t('openSettings'), side: 'bottom' },
          h(Button, {
            variant: 'ghost',
            'aria-label': t('openSettings'),
            'data-plugin-settings-shortcut': true,
            icon: h(IconSettingsOutlineRegular, { size: 18 }),
            onClick: () => {
              if (!openSettings()) setSettingsUnavailable(true);
              else setSettingsUnavailable(false);
            },
          }),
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
        data !== null
          ? h(
              'span',
              { style: { ...styles.pill, color: 'var(--dsw-alias-label-secondary)' }, title: data.remote?.errors ? JSON.stringify(data.remote.errors) : '' },
              h('span', { style: { ...styles.dot, background: statusDotColor } }),
              statusLabel,
            )
          : null,
        data !== null
          ? h('span', { style: styles.note }, data.remote?.fetchedAt ? t('updated', { value: duration(ago) }) : t('statusDisabled'))
          : null,
        accounts.length > 1
          ? h(SearchableSelect, {
              label: t('provider'),
              value: account?.id,
              options: accountOptions,
              onChange: chooseAccount,
              placeholder: t('chooseProvider'),
              searchLabel: t('searchProviders'),
              emptyMessage: t('noProviders'),
              clearLabel: t('clearSearch'),
            })
          : null,
        headerActions,
      );
      const headerStyle = {
        ...styles.header,
        flexDirection: narrow ? 'column' : 'row',
        alignItems: narrow ? 'stretch' : 'flex-start',
      };
      const errorText =
        error === null ? '' : error.kind === 'http' ? t('errorHttp', { status: error.status }) : t('unreachable');

      if (data === null) {
        return h(
          'section',
          { style: styles.page, 'aria-label': t('title'), 'data-token-usage-panel': true },
          h('header', { style: headerStyle }, titleBlock, rightGroup),
          h(
            'div',
            { style: { ...styles.body, display: 'grid', placeItems: 'center' } },
            h(
              'div',
              { style: { display: 'grid', gap: 10, justifyItems: 'center' } },
              settingsUnavailable ? h('p', { role: 'status', style: styles.note }, t('openSettingsFailed')) : null,
              error !== null
                ? h('div', { style: styles.error }, `${t('errorTitle')}: ${errorText}`)
                : h('p', { style: styles.note }, loading ? t('loading') : t('errorTitle')),
              error !== null && !loading
                ? h(
                    Button,
                    {
                      variant: 'outline',
                      size: 'sm',
                      'data-retry': true,
                      onClick: () => {
                        setLoading(true);
                        load();
                      },
                    },
                    t('errorRetry'),
                  )
                : null,
            ),
          ),
        );
      }

      const periodTabs = ['today', 'last7', 'cycle', 'all'];
      const periodLabel = (id) => (id === 'today' ? t('today') : id === 'last7' ? t('last7') : id === 'cycle' ? t('monthly') : t('all'));
      const periodItems = periodTabs.map((id) => ({
        value: id,
        label: periodLabel(id),
        id: `token-usage-period-tab-${id}`,
        panelId: `token-usage-period-panel-${id}`,
      }));
      const periods = account?.periods ?? null;
      const days = account?.days ?? [];
      // The day picked in the chart wins over the period tabs; picking one again
      // clears it, and so does the "show period" button.
      const dayEntry =
        selectedDay === null || visible('daily') === false
          ? null
          : days.find((item) => item.date === selectedDay) ?? null;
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
      const hasQuota = Array.isArray(account?.windows) && account.windows.length > 0;
      const hasLocalUsage = account !== null && account.requests > 0;
      const percentQuota =
        account?.quotaUnit === 'percent' || (account?.windows ?? []).some((window) => window?.unit === 'percent');
      const quotaPercent = (value) => `${numberLocale.format(value ?? 0)}%`;
      const anyContent = hasQuota || hasLocalUsage;
      const anyPanelEnabled = PANEL_IDS.some((id) => visible(id));
      const hasContent =
        (visible('windows') && hasQuota) ||
        (hasLocalUsage &&
          (visible('periods') ||
            visible('daily') ||
            visible('models') ||
            (visible('purchased') && account.purchased !== null && account.purchased !== undefined) ||
            (visible('moat') &&
              account.adapter === 'command-code' &&
              account.moat !== null &&
              account.moat !== undefined &&
              account.moat.membership !== null &&
              account.moat.membership !== undefined) ||
            (visible('cycles') && Array.isArray(account.cycles) && account.cycles.length > 0) ||
            (account.reconciliation !== null && account.reconciliation !== undefined)));

      return h(
        'section',
        { style: styles.page, 'aria-label': t('title'), 'data-token-usage-panel': true },
        h('header', { style: headerStyle }, titleBlock, rightGroup),
        h(
          'div',
          { style: styles.body },
          h(
            'div',
            { style: styles.stack },
            settingsUnavailable ? h('p', { role: 'status', style: styles.note }, t('openSettingsFailed')) : null,
            error !== null ? h('div', { style: styles.error }, `${t('errorTitle')}: ${errorText}`) : null,
            scanning
              ? h('p', { style: styles.note }, `${t('scanning')}: ${t('indexing', { done: data.scan.done, total: data.scan.total })}`)
              : null,
            account === null || !anyContent
              ? h('div', { style: styles.empty }, t('noUsage'))
              : !anyPanelEnabled
                ? h('div', { style: styles.empty, 'data-panels-all-hidden': true }, t('panelsAllHidden'))
                : !hasContent
                  ? h('div', { style: styles.empty, 'data-panels-no-data': true }, t('panelsNoData'))
                  : h(
                    React.Fragment,
                    null,
                    hasQuota && visible('windows')
                      ? h(
                          'div',
                          { style: styles.grid3, 'data-panel': 'windows' },
                          account.windows.map((window) => {
                            const isPercent = window.unit === 'percent';
                            const used = isPercent ? window.usedPercent : window.usedUsd;
                            const cap = isPercent ? window.capPercent : window.capUsd;
                            const ratio =
                              typeof cap === 'number' && cap > 0 && typeof used === 'number'
                                ? Math.min(1, Math.max(0, used / cap))
                                : 0;
                            const exhausted = window.exceeded === true || ratio >= 0.9;
                            const color = exhausted
                              ? 'var(--dsw-alias-state-error-primary)'
                              : ratio >= 0.7
                                ? 'var(--dsw-alias-state-warn-primary)'
                                : 'var(--dsw-alias-brand-primary)';
                            const remaining = window.resetsAt ? window.resetsAt - Date.now() : null;
                            const label =
                              window.id === 'fiveHour'
                                ? t('fiveHour')
                                : window.id === 'weekly'
                                  ? t('weekly')
                                  : t('monthly');
                            return h(
                              'div',
                              {
                                key: window.id,
                                style: styles.card,
                                'data-quota': window.id,
                                'data-unit': window.unit ?? 'usd',
                              },
                              h(
                                'div',
                                { style: { display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' } },
                                h('span', { style: styles.cardLabel }, label),
                                h(
                                  'span',
                                  {
                                    style: { ...styles.pill, fontSize: 10.5 },
                                    title: window.source === 'provider' ? t('provider') : t('estimate'),
                                  },
                                  window.source === 'provider' ? t('provider') : t('estimate'),
                                ),
                              ),
                              h(
                                'div',
                                { style: styles.money },
                                isPercent
                                  ? h(
                                      React.Fragment,
                                      null,
                                      quotaPercent(window.usedPercent),
                                      h('span', { style: styles.moneySmall }, ` ${t('used')}`),
                                    )
                                  : h(
                                      React.Fragment,
                                      null,
                                      money(window.usedUsd),
                                      window.capUsd > 0
                                        ? h('span', { style: styles.moneySmall }, ` ${t('of')} ${money(window.capUsd)}`)
                                        : h('span', { style: styles.moneySmall }, ` · ${t('noCap')}`),
                                    ),
                              ),
                              h(
                                'div',
                                {
                                  style: styles.bar,
                                  role: 'progressbar',
                                  'aria-valuemin': 0,
                                  'aria-valuemax': 100,
                                  'aria-valuenow': Math.round(ratio * 100),
                                },
                                h('div', { style: { ...styles.barFill, width: `${Math.round(ratio * 100)}%`, background: color } }),
                              ),
                              h(
                                'div',
                                { style: styles.meta },
                                h(
                                  'span',
                                  window.exceeded ? { style: { color: 'var(--dsw-alias-state-error-primary)' } } : null,
                                  isPercent
                                    ? window.exceeded
                                      ? t('limitReached')
                                      : t('remaining', { value: percent(Math.max(0, 1 - ratio)) })
                                    : cap > 0
                                      ? percent(ratio)
                                      : '—',
                                ),
                                window.id === 'monthly' && account.credits !== null && account.credits !== undefined
                                  ? h('span', null, `${t('credits')}: ${money(account.credits.monthlyRemaining)}`)
                                  : null,
                                window.id === 'monthly' &&
                                account.credits !== null &&
                                account.credits !== undefined &&
                                account.credits.purchasedRemaining > 0
                                  ? h(
                                      'span',
                                      { title: t('purchasedHint') },
                                      `${t('purchasedLabel')}: ${money(account.credits.purchasedRemaining)}`,
                                    )
                                  : null,
                                h(
                                  'span',
                                  null,
                                  remaining === null || remaining <= 0
                                    ? t('resetsSoon')
                                    : t('resetsIn', { value: duration(remaining) }),
                                ),
                              ),
                            );
                          }),
                        )
                      : null,
                    hasLocalUsage
                      ? h(
                          React.Fragment,
                          null,
                          visible('periods')
                            ? h(
                                'div',
                                { style: styles.grid4, 'data-panel': 'periods' },
                                periodsCards.map((item) =>
                                  h(
                                    'div',
                                    { key: item.id, style: styles.card },
                                    h('div', { style: styles.cardLabel }, item.label),
                                    h(
                                      'div',
                                      { style: styles.money },
                                      money(item.value.usd),
                                      item.value.usdSource === 'estimate'
                                        ? h('span', { style: { ...styles.pill, marginLeft: 6, fontSize: 10 } }, t('estimate'))
                                        : null,
                                    ),
                                    h(
                                      'div',
                                      { style: styles.meta },
                                      h('span', null, `${numberLocale.format(item.value.requests)} ${t('requests')}`),
                                      h(
                                        'span',
                                        { title: exactTokens(item.value.tokens.total) },
                                        `${tokens(item.value.tokens.total)} ${t('tokens')}`,
                                      ),
                                    ),
                                  ),
                                ),
                              )
                            : null,
                          visible('purchased') ? h(PurchasedCard, { t, account, money, percent }) : null,
                          visible('moat') ? h(MoatCard, { t, account, money, percent, narrow }) : null,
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
                          visible('daily')
                            ? h(
                                'div',
                                { style: styles.section, 'data-panel': 'daily' },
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
                              )
                            : null,
                          visible('daily') && dayEntry !== null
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
                          visible('models')
                            ? h(
                                'div',
                                { style: styles.section, 'data-panel': 'models' },
                                h(
                                  'div',
                                  {
                                    style: {
                                      display: 'flex',
                                      alignItems: narrow ? 'flex-start' : 'center',
                                      justifyContent: 'space-between',
                                      gap: 10,
                                      flexDirection: narrow ? 'column' : 'row',
                                      flexWrap: 'wrap',
                                    },
                                  },
                                  h('h2', { style: styles.sectionTitle }, tableLabel),
                                  dayEntry !== null ? h('span', { style: styles.sectionHint }, t('dayTableHint')) : null,
                                  h(
                                    'div',
                                    {
                                      style: {
                                        marginLeft: narrow ? 0 : 'auto',
                                        width: narrow ? '100%' : 'auto',
                                        opacity: dayEntry !== null ? 0.5 : 1,
                                      },
                                    },
                                    h(SegmentedTabs, {
                                      items: periodItems,
                                      value: period,
                                      onChange: (next) => {
                                        setSelectedDay(null);
                                        setPeriod(next);
                                      },
                                      label: t('period'),
                                      size: 'sm',
                                    }),
                                  ),
                                ),
                                h(
                                  'div',
                                  {
                                    role: 'tabpanel',
                                    id: `token-usage-period-panel-${period}`,
                                    'aria-labelledby': `token-usage-period-tab-${period}`,
                                    style: { display: 'grid', gap: 10 },
                                  },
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
                              )
                            : null,
                          visible('cycles') ? h(CyclesSection, { t, account, money, stamp, day, narrow }) : null,
                        )
                      : hasQuota
                        ? h('div', { style: styles.empty }, t('noLocalUsage'))
                        : null,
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
              h(
                'p',
                { style: styles.note },
                percentQuota
                  ? t('footerQuota')
                  : status === 'ok' || status === 'stale'
                    ? t('footerProvider')
                    : t('footerLocal'),
              ),
              percentQuota ? null : h('p', { style: styles.note }, t('footerAlpha')),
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
              Button,
              {
                key: item.date,
                variant: 'ghost',
                size: 'sm',
                title: `${fullDay(item.date)}: ${money(item.usd)} · ${tokens(item.tokens.total)} ${t('tokens')}`,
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
            Button,
            {
              variant: 'outline',
              size: 'sm',
              style: { marginLeft: narrow ? 0 : 'auto' },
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
            h('div', { style: { ...styles.money, marginTop: 2 } }, new Intl.NumberFormat(locale || 'en').format(entry.requests)),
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
              h('span', null, top === null ? '' : t('callsCount', { value: new Intl.NumberFormat(locale || 'en').format(top.requests) })),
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
        { style: styles.card, 'data-purchased': true, 'data-panel': 'purchased' },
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
      // The membership price list belongs to Command Code only.
      if (account?.adapter !== 'command-code') return null;
      const moat = account?.moat;
      if (moat === null || moat === undefined || moat.membership === null) return null;
      const estimate = moat.estimate ?? {};
      const applied = moat.applied === 'provider';
      return h(
        'div',
        { style: styles.card, 'data-moat': true, 'data-panel': 'moat' },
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
        { style: styles.section, 'data-cycles': true, 'data-panel': 'cycles' },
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
                h('th', { style: { ...styles.th, ...styles.thLeft } }, t('cycleColumn')),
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
      const requests = new Intl.NumberFormat(props.locale || 'en');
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

    /**
     * Provider selector in the global sidebar footer. It reads the discovered
     * accounts from the lightweight health route and shares the same stored
     * choice as the page picker.
     */
    function ProviderFooter(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key;
      const wide = props.wide !== false;
      const [accounts, setAccounts] = React.useState([]);
      const [chosen, setChosen] = React.useState(() => readSavedAccount());

      React.useEffect(() => {
        let cancelled = false;
        (async () => {
          try {
            const response = await fetch('/token-usage/health', {
              method: 'GET',
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
            });
            if (!response.ok) return;
            const body = await response.json();
            if (!cancelled && Array.isArray(body?.accounts)) {
              setAccounts(body.accounts.filter((item) => item && typeof item.id === 'string'));
            }
          } catch {
            /* the selector stays absent while the Host is unavailable */
          }
        })();
        return () => {
          cancelled = true;
        };
      }, []);

      if (!wide || accounts.length === 0) return null;
      const options = accounts.map((item) => ({ value: item.id, label: item.displayName ?? item.id }));
      const saved = readSavedAccount();
      const current = options.some((option) => option.value === chosen)
        ? chosen
        : options.find((option) => option.value === saved)?.value ?? options[0].value;
      const choose = (id) => {
        setChosen(id);
        saveAccount(id);
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          try {
            window.dispatchEvent(new Event('token-usage:account-changed'));
          } catch {
            /* the page also reads the saved account on mount */
          }
        }
      };
      return h(
        'div',
        { style: { width: '100%', padding: '0 8px 6px', boxSizing: 'border-box' }, 'data-token-usage-provider': true },
        h(SearchableSelect, {
          label: t('provider'),
          value: current,
          options,
          onChange: choose,
          placeholder: t('chooseProvider'),
          searchLabel: t('searchProviders'),
          emptyMessage: t('noProviders'),
          clearLabel: t('clearSearch'),
          portal: true,
        }),
      );
    }

    function apply(ctx, config) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { en, pt, es, zh }), 'token-usage: dictionaries');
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
      ctx.slots.inject('plugins.bundle.config', () =>
        ctx.slots.register(
          {
            name: 'plugins.bundle.config',
            key: PACKAGE_NAME,
            locale: NS,
            inject: () => ({
              getConfigForm: () => resolveConfigForm(ctx),
            }),
          },
          PluginSettings,
        ),
      );
      ctx.slots.inject('sidebar.footer.action', () =>
        ctx.slots.register(
          {
            name: 'sidebar.footer.action',
            id: 'token-usage-provider',
            locale: NS,
            inject: () => ({}),
          },
          ProviderFooter,
        ),
      );
      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => {
              const refresh = config?.refreshSeconds;
              const refreshValue = refresh !== null && typeof refresh === 'object' && typeof refresh.get === 'function' ? refresh.get() : refresh;
              return {
                refreshSeconds: Number(refreshValue) || 60,
                openSettings: () => openPluginSettings(ctx, PACKAGE_NAME),
                getLocale: () => activeLocaleOf(ctx),
              };
            },
          },
          Panel,
        ),
      );
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
