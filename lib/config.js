/**
 * Plugin configuration.
 *
 * Nothing about a deployment's routes, credential name, or base URL is required
 * here: the Host discovers Command Code routes from the DSH provider
 * configuration and reads the credential name from the route that owns them.
 * The optional fields exist for a deployment that wants to override discovery,
 * and for a provider with no discovery path at all.
 *
 * @module @kara/dsh-token-usage/config
 */
import z from '@deepseek-ai/schemastery';

/** @param {string} text */
const text = (description) => z.string().default('').description(description);

export const Config = z.object({
  timeZone: z
    .string()
    .default('America/Sao_Paulo')
    .description('Fuso usado nos baldes de dia, semana e mes. As janelas do provedor sao absolutas e nao dependem dele.'),
  dataDir: text('Diretorio do indice de uso. Vazio grava em token-usage dentro do DSH_HOME.'),
  refreshSeconds: z
    .number()
    .min(10)
    .max(3600)
    .default(60)
    .description('Intervalo de atualizacao do painel no navegador.'),
  remote: z
    .object({
      enabled: z.boolean().default(true).description('Le a cota e o resumo oficiais na API do provedor. Desligar deixa so a medicao local.'),
      credential: text('Credencial usada por todas as contas. Vazio usa o apiKeyEnv de cada rota descoberta.'),
      baseURL: text('Host da API do provedor. Vazio usa a origem da rota descoberta no provider do DSH.'),
      timeoutMs: z.number().min(1000).max(30000).default(8000).description('Prazo de cada leitura remota.'),
      cacheSeconds: z.number().min(10).max(600).default(60).description('Validade do cache da leitura remota.'),
    })
    .description('Fonte oficial de cota e custo.'),
  accounts: z
    .array(
      z.object({
        id: z.string().description('Identificador da conta usada no painel.'),
        displayName: text('Nome exibido no painel. Vazio usa o id.'),
        adapter: text('Adaptador remoto. Vazio significa somente medicao local.'),
        pricing: text('Perfil de precos em pricing/<nome>.json. Vazio significa sem custo estimado.'),
        plan: text('Identificador do plano, apenas para exibicao e para o rotulo derivado.'),
        providers: z
          .array(z.string())
          .default([])
          .description('Rotas de provedor do DSH que pertencem a esta conta. Vazio usa as rotas descobertas.'),
        apiKeyEnv: text('Credencial da conta. Vazio usa o apiKeyEnv da rota descoberta.'),
        baseURL: text('Host da API da conta. Vazio usa a origem da rota descoberta.'),
        fallbackCaps: z
          .object({
            fiveHourUsd: z.number().min(0).default(0).description('Teto da janela de 5 horas quando a API do provedor nao responde.'),
            weeklyUsd: z.number().min(0).default(0).description('Teto da janela semanal quando a API nao responde.'),
            cycleUsd: z.number().min(0).default(0).description('Teto do ciclo quando a API nao responde.'),
            cycleDay: z.number().min(1).max(28).default(1).description('Dia do mes em que o ciclo comeca, quando a API nao informa.'),
          })
          .description('Tetos de reserva, usados apenas quando a leitura remota falha.'),
      }),
    )
    .default([])
    .description('Contas de provedor. Vazio descobre as rotas Command Code no provider do DSH e agrupa por host.'),
});

export default Config;
