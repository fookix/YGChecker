/* П. 1.4 + 1.13.x: платежи только через SDK Яндекс.Игр.
 * Позитивные сигналы: getPayments / ysdk.payments / purchase / consumePurchase /
 * getCatalog / getPurchases. Red flags: внешние платёжные системы. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'payments-sdk',
    title: 'Платежи через SDK: getPayments / purchase / consumePurchase / getCatalog / getPurchases',
    plain: 'Покупки за реальные деньги — только через Яндекс (игрок платит со своего кошелька Яндекса). Свои кассы, Stripe, PayPal и прочее — запрещены. Цены должны совпадать с тем, что заведено в Консоли разработчика.',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.4',
    docUrl: YGChecker.utils.docs.sdkPurchases,
    check: async function (ctx) {
      var sdk = await ctx.scanner.scan(
        /(getPayments\s*\(|\.payments\s*\.|\.purchase\s*\(|consumePurchase|getCatalog|getPurchases)/g,
        { maxPerFile: 6, maxTotal: 40 }
      );
      var external = await ctx.scanner.scan(
        /(stripe|paypal|yookassa|yandex\.kassa|cloudpayments|paysera|xsolla)/gi,
        { excludeVendor: true, maxPerFile: 3, maxTotal: 20 }
      );

      if (external.length) {
        return {
          status: 'fail',
          summary: 'Найдены признаки внешней платёжной системы',
          details: 'Все внутриигровые покупки — только через SDK Яндекс.Игр (п. 1.4). Внешние платёжные системы запрещены.',
          matches: external
        };
      }
      if (sdk.length) {
        return {
          status: 'pass',
          summary: 'Использование платёжного API SDK найдено (' + sdk.length + ')',
          details: 'Проверь вручную по п. 1.13: consumePurchase для потребляемых, каталог и цены синхронизированы с Консолью (п. 1.13.6), валюта — RUB (п. 1.13.2).',
          matches: sdk
        };
      }
      return {
        status: 'info',
        summary: 'Платежи не используются',
        details: 'Допустимо, если инап-покупки не планируются.'
      };
    }
  });
})();
