/* Clean zero-dependency Ad-Ops calculation & UTM engine (UMD: Browser + Node) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AdOpsCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function toNum(v, fallback) {
    if (v === '' || v === null || v === undefined) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  }

  function round(n, decimals) {
    const f = Math.pow(10, decimals);
    return Math.round((n + Number.EPSILON) * f) / f;
  }

  /**
   * 1. Break-Even ROAS & Max CPA Calculator
   */
  function calculateBreakEven(input) {
    const aov = toNum(input.aov, NaN);
    const grossMarginPct = toNum(input.grossMarginPct, NaN);
    const variableFee = toNum(input.variableFee, 0);
    const refundRatePct = toNum(input.refundRatePct, 0);
    const targetProfitPct = toNum(input.targetProfitPct, 0);

    if (!Number.isFinite(aov) || aov <= 0) {
      return { valid: false, error: 'Average Order Value (AOV) must be greater than $0.' };
    }
    if (!Number.isFinite(grossMarginPct) || grossMarginPct <= 0 || grossMarginPct > 100) {
      return { valid: false, error: 'Gross margin must be between 0.01% and 100%.' };
    }
    if (!Number.isFinite(variableFee) || variableFee < 0) {
      return { valid: false, error: 'Variable fee per order cannot be negative.' };
    }
    if (!Number.isFinite(refundRatePct) || refundRatePct < 0 || refundRatePct >= 100) {
      return { valid: false, error: 'Refund rate must be between 0% and 99.9%.' };
    }
    if (!Number.isFinite(targetProfitPct) || targetProfitPct < 0 || targetProfitPct >= 100) {
      return { valid: false, error: 'Target net profit margin must be between 0% and 99.9%.' };
    }

    const netRevenuePerOrder = aov * (1 - refundRatePct / 100);
    const grossProfit = netRevenuePerOrder * (grossMarginPct / 100);
    const contributionMargin = grossProfit - variableFee;

    if (contributionMargin <= 0) {
      return {
        valid: false,
        error: 'Contribution margin is $0 or negative after fees and refunds. Raise AOV, improve margin, or lower per-order fees.',
        netRevenuePerOrder: round(netRevenuePerOrder, 2),
        contributionMargin: round(contributionMargin, 2),
      };
    }

    const effectiveMarginRatio = contributionMargin / aov;
    const breakEvenRoas = aov / contributionMargin;
    const maxCpa = contributionMargin;

    let targetRoas = null;
    let targetMaxCpa = null;
    let targetWarning = null;

    if (targetProfitPct > 0) {
      const targetRatio = targetProfitPct / 100;
      const allowableAdRatio = effectiveMarginRatio - targetRatio;
      if (allowableAdRatio <= 0) {
        targetWarning =
          'Target profit margin (' +
          round(targetProfitPct, 2) +
          '%) equals or exceeds your effective contribution margin (' +
          round(effectiveMarginRatio * 100, 2) +
          '%).';
      } else {
        targetRoas = round(1 / allowableAdRatio, 2);
        targetMaxCpa = round(aov * allowableAdRatio, 2);
      }
    }

    return {
      valid: true,
      error: null,
      netRevenuePerOrder: round(netRevenuePerOrder, 2),
      contributionMargin: round(contributionMargin, 2),
      effectiveMarginPct: round(effectiveMarginRatio * 100, 2),
      breakEvenRoas: round(breakEvenRoas, 2),
      maxCpa: round(maxCpa, 2),
      targetRoas: targetRoas,
      targetMaxCpa: targetMaxCpa,
      targetWarning: targetWarning,
    };
  }

  /**
   * 2. Multi-Platform UTM Builder & Validator (Google / Meta / TikTok)
   */
  const PLATFORM_PRESETS = {
    google: {
      label: 'Google Ads',
      utm_source: 'google',
      utm_medium: 'cpc',
      utm_campaign: '{campaignid}',
      utm_content: '{creative}',
      utm_term: '{keyword}',
    },
    meta: {
      label: 'Meta Ads',
      utm_source: 'meta',
      utm_medium: 'paid_social',
      utm_campaign: '{{campaign.name}}',
      utm_content: '{{ad.name}}',
      utm_term: '{{adset.name}}',
    },
    tiktok: {
      label: 'TikTok Ads',
      utm_source: 'tiktok',
      utm_medium: 'paid_social',
      utm_campaign: '__CAMPAIGN_NAME__',
      utm_content: '__CID_NAME__',
      utm_term: '__AID_NAME__',
    },
    custom: {
      label: 'Custom',
      utm_source: '',
      utm_medium: '',
      utm_campaign: '',
      utm_content: '',
      utm_term: '',
    },
  };

  function isDynamicMacro(val) {
    return /^(\{\{[^}]+\}\}|\{[^}]+\}|__[A-Z0-9_]+__)$/.test(val);
  }

  function normalizeUtmValue(val, normalizeCase) {
    const trimmed = String(val || '').trim();
    if (!trimmed) return '';
    if (isDynamicMacro(trimmed)) return trimmed;
    if (!normalizeCase) return trimmed;
    return trimmed.toLowerCase().replace(/\s+/g, '_');
  }

  function buildAndValidateUtm(input) {
    const rawUrl = String(input.baseUrl || '').trim();
    const normalizeCase = input.normalizeCase !== false;
    const warnings = [];
    const errors = [];

    if (!rawUrl) {
      errors.push('Destination URL is required.');
      return { valid: false, errors: errors, warnings: warnings, finalUrl: '', params: {} };
    }

    let urlToParse = rawUrl;
    if (!/^https?:\/\//i.test(urlToParse)) {
      if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(urlToParse)) {
        urlToParse = 'https://' + urlToParse;
        warnings.push('Added missing https:// scheme automatically.');
      } else {
        errors.push('Enter a valid http(s) URL (for example, https://example.com/landing).');
        return { valid: false, errors: errors, warnings: warnings, finalUrl: '', params: {} };
      }
    }

    let parsed;
    try {
      parsed = new URL(urlToParse);
    } catch (_) {
      errors.push('Destination URL could not be parsed. Check domain and path syntax.');
      return { valid: false, errors: errors, warnings: warnings, finalUrl: '', params: {} };
    }

    if (parsed.protocol === 'http:') {
      warnings.push('Destination uses http:// instead of https:// — switch to HTTPS to avoid redirect stripping.');
    }

    const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    const requiredKeys = ['utm_source', 'utm_medium', 'utm_campaign'];
    const params = {};

    keys.forEach(function (k) {
      const raw = String(input[k] || '').trim();
      if (!raw) {
        if (requiredKeys.indexOf(k) !== -1) {
          errors.push('Missing required parameter: ' + k + '.');
        }
        return;
      }

      if (!isDynamicMacro(raw)) {
        if (/[A-Z]/.test(raw) && !normalizeCase) {
          warnings.push(k + ' contains uppercase letters; GA4 treats UTM values as case-sensitive.');
        }
        if (/\s/.test(raw) && !normalizeCase) {
          warnings.push(k + ' contains spaces; underscores or hyphens are cleaner in analytics reports.');
        }
      }

      if (parsed.searchParams.has(k)) {
        warnings.push('Replaced existing ' + k + ' parameter already present on the destination URL.');
      }

      const clean = normalizeUtmValue(raw, normalizeCase);
      params[k] = clean;
    });

    if (errors.length > 0) {
      return { valid: false, errors: errors, warnings: warnings, finalUrl: '', params: params };
    }

    // Build query string preserving existing non-UTM params and keeping platform macros readable
    const keptEntries = [];
    parsed.searchParams.forEach(function (value, key) {
      if (keys.indexOf(key) === -1) {
        keptEntries.push([key, value]);
      }
    });

    Object.keys(params).forEach(function (k) {
      keptEntries.push([k, params[k]]);
    });

    const queryParts = keptEntries.map(function (pair) {
      const k = encodeURIComponent(pair[0]);
      const v = isDynamicMacro(pair[1]) ? pair[1] : encodeURIComponent(pair[1]);
      return k + '=' + v;
    });

    const baseWithoutSearch = parsed.origin + parsed.pathname;
    const hash = parsed.hash || '';
    const finalUrl = baseWithoutSearch + (queryParts.length ? '?' + queryParts.join('&') : '') + hash;

    if (finalUrl.length > 2000) {
      warnings.push('Final URL exceeds 2,000 characters (' + finalUrl.length + '), which some ad platforms truncate.');
    }

    return {
      valid: true,
      errors: errors,
      warnings: warnings,
      finalUrl: finalUrl,
      params: params,
    };
  }

  /**
   * 3. Funnel Drop-Off & Revenue Leak Estimator
   */
  function estimateFunnelLeak(input) {
    const adSpend = toNum(input.adSpend, NaN);
    const cpc = toNum(input.cpc, NaN);
    const lpToLeadPct = toNum(input.lpToLeadPct, NaN);
    const leadToSalePct = toNum(input.leadToSalePct, NaN);
    const aov = toNum(input.aov, NaN);
    const targetLpPct = toNum(input.targetLpPct, lpToLeadPct);
    const targetClosePct = toNum(input.targetClosePct, leadToSalePct);

    if (!Number.isFinite(adSpend) || adSpend < 0) {
      return { valid: false, error: 'Ad spend must be $0 or greater.' };
    }
    if (!Number.isFinite(cpc) || cpc <= 0) {
      return { valid: false, error: 'Average CPC must be greater than $0.' };
    }
    if (!Number.isFinite(lpToLeadPct) || lpToLeadPct < 0 || lpToLeadPct > 100) {
      return { valid: false, error: 'Landing page conversion rate must be between 0% and 100%.' };
    }
    if (!Number.isFinite(leadToSalePct) || leadToSalePct < 0 || leadToSalePct > 100) {
      return { valid: false, error: 'Checkout / close rate must be between 0% and 100%.' };
    }
    if (!Number.isFinite(aov) || aov < 0) {
      return { valid: false, error: 'Average Order Value (AOV) must be $0 or greater.' };
    }
    if (!Number.isFinite(targetLpPct) || targetLpPct < 0 || targetLpPct > 100) {
      return { valid: false, error: 'Target landing page rate must be between 0% and 100%.' };
    }
    if (!Number.isFinite(targetClosePct) || targetClosePct < 0 || targetClosePct > 100) {
      return { valid: false, error: 'Target checkout / close rate must be between 0% and 100%.' };
    }

    const clicks = adSpend === 0 ? 0 : adSpend / cpc;
    const leads = clicks * (lpToLeadPct / 100);
    const sales = leads * (leadToSalePct / 100);
    const revenue = sales * aov;
    const currentRoas = adSpend > 0 ? revenue / adSpend : 0;
    const currentCpa = sales > 0 ? adSpend / sales : null;

    const lpDropCount = clicks - leads;
    const lpDropPct = clicks > 0 ? (lpDropCount / clicks) * 100 : 0;
    const closeDropCount = leads - sales;
    const closeDropPct = leads > 0 ? (closeDropCount / leads) * 100 : 0;

    let primaryBottleneck = 'None (zero traffic)';
    if (clicks > 0) {
      if (lpDropPct >= closeDropPct) {
        primaryBottleneck = 'Landing Page → Lead / Cart (' + round(lpDropPct, 1) + '% drop-off)';
      } else {
        primaryBottleneck = 'Lead / Cart → Purchase (' + round(closeDropPct, 1) + '% drop-off)';
      }
    }

    const projectedLeads = clicks * (targetLpPct / 100);
    const projectedSales = projectedLeads * (targetClosePct / 100);
    const projectedRevenue = projectedSales * aov;
    const projectedRoas = adSpend > 0 ? projectedRevenue / adSpend : 0;
    const incrementalSales = projectedSales - sales;
    const incrementalRevenue = projectedRevenue - revenue;

    return {
      valid: true,
      error: null,
      clicks: round(clicks, 1),
      leads: round(leads, 1),
      sales: round(sales, 1),
      revenue: round(revenue, 2),
      currentRoas: round(currentRoas, 2),
      currentCpa: currentCpa === null ? null : round(currentCpa, 2),
      lpDropCount: round(lpDropCount, 1),
      lpDropPct: round(lpDropPct, 1),
      closeDropCount: round(closeDropCount, 1),
      closeDropPct: round(closeDropPct, 1),
      primaryBottleneck: primaryBottleneck,
      projectedSales: round(projectedSales, 1),
      projectedRevenue: round(projectedRevenue, 2),
      projectedRoas: round(projectedRoas, 2),
      incrementalSales: round(incrementalSales, 1),
      incrementalRevenue: round(incrementalRevenue, 2),
    };
  }

  return {
    PLATFORM_PRESETS: PLATFORM_PRESETS,
    calculateBreakEven: calculateBreakEven,
    buildAndValidateUtm: buildAndValidateUtm,
    estimateFunnelLeak: estimateFunnelLeak,
  };
});
