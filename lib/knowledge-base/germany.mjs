/**
 * 🇩🇪 Germany — Consumer Rights Knowledge Base
 *
 * Core legal framework for e-commerce return/refund/shipping policies.
 * Based on BGB (Bürgerliches Gesetzbuch) and EGBGB (Einführungsgesetz zum BGB).
 *
 * Primary sources:
 *   - BGB §312d  — Information obligations for distance contracts
 *   - BGB §312g  — Right of withdrawal (Widerrufsrecht)
 *   - BGB §355   — Withdrawal period (14 days)
 *   - BGB §356   — Standard withdrawal form
 *   - BGB §357   — Effects of withdrawal (return costs, refund timeline)
 *   - BGB §437   — Warranty rights (Mängelhaftung)
 *   - BGB §475   — Consumer goods warranty (2 years)
 *   - EU Directive 2011/83/EU (transposed into BGB)
 */
export const germany = {
  country: 'DE',
  countryName: 'Germany',
  countryNameLocal: 'Deutschland',
  language: 'de',
  currency: 'EUR',
  rules: [
    // ─── RETURN & REFUND ─────────────────────────────────────────────

    {
      id: 'DE-RR-001',
      policyType: 'return_refund',
      requirement:
        '消费者享有14天无理由撤回权（Widerrufsrecht），从收到商品之日起计算。不需要提供理由。',
      severity: 'error',
      legalCitation: 'BGB §355(1)',
      appliesIf: '所有B2C远程销售合同（电商、电话销售等）',
      check: { type: 'keyword', keywords: ['14', '14天', '14 Tage', '撤回', 'Widerrufsrecht'] },
      defaultClause: {
        en: 'You have the right to withdraw from this contract within 14 days without giving any reason.',
        local:
          'Sie haben das Recht, binnen 14 Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen.',
      },
      exceptions: [
        '个性化定制商品（Custom-made goods）',
        '密封商品已拆封（因健康/卫生原因）',
        '数字内容已开始下载/流媒体',
      ],
    },

    {
      id: 'DE-RR-002',
      policyType: 'return_refund',
      requirement:
        '撤回期从消费者或消费者指定的第三方（非承运人）取得商品占有之日起计算。',
      severity: 'error',
      legalCitation: 'BGB §355(2)',
      appliesIf: '商品合同',
      check: { type: 'keyword', keywords: ['占有', 'Besitz', '收到', 'erhalten'] },
      defaultClause: {
        en: 'The withdrawal period expires 14 days after the day on which you acquire physical possession of the goods.',
        local:
          'Die Widerrufsfrist beträgt 14 Tage ab dem Tag, an dem Sie oder ein von Ihnen benannter Dritter, der nicht der Beförderer ist, die Waren in Besitz genommen haben.',
      },
    },

    {
      id: 'DE-RR-003',
      policyType: 'return_refund',
      requirement:
        '卖家必须在收到撤回通知后14天内退款。可以使用与消费者支付相同的支付方式退款。',
      severity: 'error',
      legalCitation: 'BGB §357(1)',
      appliesIf: '消费者行使撤回权',
      check: { type: 'keyword', keywords: ['14', '退款', 'Rückzahlung', '14 Tage'] },
      defaultClause: {
        en: 'We will reimburse all payments received from you within 14 days from the day on which we are informed about your decision to withdraw.',
        local:
          'Wir erstatten alle Zahlungen, die wir von Ihnen erhalten haben, unverzüglich und spätestens binnen 14 Tagen ab dem Tag, an dem die Mitteilung über Ihren Widerruf bei uns eingegangen ist.',
      },
    },

    {
      id: 'DE-RR-004',
      policyType: 'return_refund',
      requirement:
        '对于商品合同，卖家可以在收到退货前 withhold 退款。如果商品价值不超过40欧元，或商品价值已注明不可退货，退货费用可以由消费者承担（需在合同中明确告知）。',
      severity: 'warning',
      legalCitation: 'BGB §357(2)',
      appliesIf: '消费者已行使撤回权但未退回商品',
      check: { type: 'keyword', keywords: ['退回', 'Rücksendung', '退款保留', 'einbehalten'] },
      defaultClause: {
        en: 'We may withhold reimbursement until we have received the goods back or you have supplied evidence of having sent back the goods, whichever is the earliest.',
        local:
          'Wir können die Rückzahlung verweigern, bis wir die Waren wieder zurückerhalten haben oder bis Sie den Nachweis erbracht haben, dass Sie die Waren zurückgesandt haben, je nachdem, welches der frühere Zeitpunkt ist.',
      },
    },

    {
      id: 'DE-RR-005',
      policyType: 'return_refund',
      requirement:
        '如果商品价值在40欧元以下，消费者需承担退货的直接运费。否则卖家承担，除非卖家在合同中明确告知消费者需承担退货费用。',
      severity: 'warning',
      legalCitation: 'BGB §357(6)',
      appliesIf: '消费者行使撤回权并退回价值不超过40欧元的商品',
      check: { type: 'keyword', keywords: ['运费', 'Rücksendekosten', '40'] },
      defaultClause: {
        en: 'If the value of the goods does not exceed 40 EUR, you must bear the direct cost of returning the goods.',
        local:
          'Die unmittelbaren Kosten der Rücksendung der Waren sind von Ihnen zu tragen, wenn der Preis der zurückzusendenden Sache 40 EUR nicht übersteigt.',
      },
    },

    {
      id: 'DE-RR-006',
      policyType: 'return_refund',
      requirement:
        '消费者对商品的贬值负责，仅限因超出检查商品性质、特性、功能所需的必要操作导致的贬值。',
      severity: 'warning',
      legalCitation: 'BGB §357(7)',
      appliesIf: '消费者以超出必要范围的方式使用商品',
      check: { type: 'semantic', keywords: ['贬值', 'Wertverlust', '超出'] },
      defaultClause: {
        en: 'You are only liable for any diminished value of the goods resulting from handling other than what is necessary to establish the nature, characteristics, and functioning of the goods.',
        local:
          'Sie müssen für einen etwaigen Wertverlust der Waren nur aufkommen, wenn dieser auf einen Umgang mit den Waren zurückzuführen ist, der zur Prüfung der Beschaffenheit, der Eigenschaften und der Funktionsweise der Waren nicht notwendig war.',
      },
    },

    // ─── WARRANTY ─────────────────────────────────────────────────────

    {
      id: 'DE-WR-001',
      policyType: 'warranty',
      requirement: '消费者购买的消费品享有2年法定保修期（Sachmängelhaftung / Gewährleistung）。',
      severity: 'error',
      legalCitation: 'BGB §437, §438',
      appliesIf: '消费品（B2C）',
      check: { type: 'keyword', keywords: ['2', '两年', '保修', 'Gewährleistung', 'Garantie'] },
      defaultClause: {
        en: 'There is a statutory warranty period of 2 years for consumer goods.',
        local:
          'Es besteht eine gesetzliche Gewährleistungsfrist von 2 Jahren für Verbrauchsgüter.',
      },
    },

    {
      id: 'DE-WR-002',
      policyType: 'warranty',
      requirement:
        '在购买后的第一年内（6个月后修订），瑕疵推定为购买时已存在（Beweislastumkehr）。卖家需承担举证责任倒置。',
      severity: 'error',
      legalCitation: 'BGB §477',
      appliesIf: '消费者在购买后1年内报告瑕疵',
      check: { type: 'keyword', keywords: ['1', '6个月', 'Beweislast', '举证', 'Vermutung'] },
      defaultClause: {
        en: 'Within the first year after purchase, it is presumed that the defect existed at the time of delivery.',
        local:
          'Innerhalb des ersten Jahres nach dem Kauf wird vermutet, dass der Mangel bereits zum Zeitpunkt der Lieferung bestand.',
      },
    },

    {
      id: 'DE-WR-003',
      policyType: 'warranty',
      requirement:
        '法定保修期内，卖家可选择修复（Nachbesserung）或换货（Ersatzlieferung），消费者需先给两次补救机会。',
      severity: 'info',
      legalCitation: 'BGB §439',
      appliesIf: '消费者在保修期内报告瑕疵',
      check: { type: 'keyword', keywords: ['修复', 'Nachbesserung', '换货', 'Ersatzlieferung'] },
      defaultClause: {
        en: 'We will first attempt to remedy the defect by repair or replacement.',
        local:
          'Wir werden zunächst versuchen, den Mangel durch Nachbesserung oder Ersatzlieferung zu beheben.',
      },
    },

    // ─── INFORMATION OBLIGATIONS ──────────────────────────────────────

    {
      id: 'DE-INFO-001',
      policyType: 'terms',
      requirement:
        '必须在合同中提供撤回权说明（Widerrufsbelehrung），包含标准撤回表格模板。',
      severity: 'error',
      legalCitation: 'BGB §312d, §356',
      appliesIf: 'B2C远程销售合同',
      check: { type: 'keyword', keywords: ['撤回', 'Widerrufsbelehrung', 'Muster-Widerrufsformular'] },
      defaultClause: {
        en: 'Model withdrawal form must be provided as part of the withdrawal policy.',
        local:
          'Das Muster-Widerrufsformular ist Teil der Widerrufsbelehrung und muss mitgeliefert werden.',
      },
    },

    {
      id: 'DE-INFO-002',
      policyType: 'terms',
      requirement:
        '必须提供售后客服信息：卖家全称、地址、联系方式、增值税号（USt-ID），及商业登记信息。',
      severity: 'error',
      legalCitation: 'EGBGB Art. 246 §1, §2',
      appliesIf: '所有电商交易',
      check: {
        type: 'keyword',
        keywords: ['地址', 'Anschrift', 'USt-ID', 'Handelsregister', '客服'],
      },
      defaultClause: {
        en: 'We provide our full company name, address, contact information, VAT ID, and commercial register entry.',
        local:
          'Wir stellen unseren vollständigen Firmennamen, Anschrift, Kontaktdaten, USt-Identifikationsnummer und Handelsregistereintrag zur Verfügung.',
      },
    },

    // ─── SHIPPING ──────────────────────────────────────────────────────

    {
      id: 'DE-SHIP-001',
      policyType: 'shipping',
      requirement: '必须在消费者下单前明确告知总价（包含所有税费和运费）。价格信息必须清晰无误。',
      severity: 'error',
      legalCitation: 'BGB §312d, EGBGB Art. 246 §3',
      appliesIf: '所有电商交易',
      check: { type: 'keyword', keywords: ['总价', 'Gesamtpreis', '含', 'inkl'] },
      defaultClause: {
        en: 'The total price including all taxes and shipping costs must be clearly displayed before the order is placed.',
        local:
          'Der Gesamtpreis einschließlich aller Steuern und Versandkosten muss vor Abgabe der Bestellung klar angezeigt werden.',
      },
    },

    {
      id: 'DE-SHIP-002',
      policyType: 'shipping',
      requirement: '如果无法按约定时间发货，必须立即通知消费者并告知新的预计交付日期。',
      severity: 'warning',
      legalCitation: 'BGB §312e',
      appliesIf: '无法按时履行合同',
      check: { type: 'keyword', keywords: ['延迟', 'Verzögerung', '通知', 'benachrichtigen'] },
      defaultClause: {
        en: 'If delivery cannot be made within the agreed timeframe, we will notify you immediately and inform you of the new expected delivery date.',
        local:
          'Wenn die Lieferung nicht innerhalb der vereinbarten Frist erfolgen kann, werden wir Sie unverzüglich benachrichtigen und über den voraussichtlichen Liefertermin informieren.',
      },
    },
  ],
}
