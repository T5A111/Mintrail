export interface UpdateCheckDTO {
  current_version: string;
  latest_version: string;
  update_available: boolean;
  release_url: string;
  release_notes: string;
  published_at?: string;
  checked_at?: string;
  disabled: boolean;
  error?: string;
}

export interface FeatureFlags {
  edition: 'oss' | 'pro';
  hide_powered_by: boolean;
  multi_store: boolean;
  license_keys: boolean;
  pdf_receipts: boolean;
  subscriptions: boolean;
}

export interface TokenSpec {
  symbol: string;
  contract: string;
  decimals: number;
}

export interface AdminChainConfig {
  chain_id: string;
  family: string;
  name: string;
  evm_chain_id: number;
  is_testnet: boolean;
  enabled: boolean;
  rpc_urls: string[];
  required_confirmations: number;
  last_scanned_block: number;
}

export interface PublicChainSpec {
  chain_id: string;
  family?: string;
  name: string;
  evm_chain_id: number;
  is_testnet: boolean;
  receive_address?: string;
  explorer_tx_url_template: string;
  tokens: TokenSpec[];
}

export interface PublicConfig {
  brand: {
    name: string;
    logo_url: string;
    primary_color: string;
  };
  support_url?: string;
  pro_checkout_url?: string;
  onramp?: {
    enabled: boolean;
    provider: string;
  };
  flags: FeatureFlags;
  chains: PublicChainSpec[];
}

export interface SetupStatus {
  setup_completed: boolean;
  flags: FeatureFlags;
  chains: AdminChainConfig[];
}

export interface PublicFiatProviderDTO {
  id: string;
  name: string;
  region: string;
}

export interface FiatCheckoutResultDTO {
  provider_id: string;
  payment_method: string;
  action_type: 'qr' | 'redirect' | 'form_html';
  qr_code_url?: string;
  redirect_url?: string;
  form_html?: string;
  provider_ref?: string;
}

export interface ProviderFieldSchema {
  key: string;
  label: string;
  secret: boolean;
  multiline?: boolean;
  placeholder?: string;
  options?: string[];
}

export interface AdminProviderDTO {
  id: string;
  name: string;
  region: string;
  description: string;
  enabled: boolean;
  sandbox: boolean;
  configured: boolean;
  webhook_url: string;
  fields: ProviderFieldSchema[];
  values: Record<string, string>;
}

export interface AdminProvidersResponse {
  usdc_discount_percent: string;
  providers: AdminProviderDTO[];
}

export interface OrderDTO {
  id: string;
  external_id?: string;
  payment_link_id?: string;
  title: string;
  amount_usd: string;
  amount_units: string;
  fiat_amount?: string;
  fiat_currency?: string;
  usdc_discount_percent?: number;
  payment_method?: string;
  received_usd: string;
  status: 'pending' | 'confirming' | 'paid' | 'expired';
  receive_address: string;
  paid_chain_id?: string;
  paid_token?: string;
  paid_tx_hash?: string;
  redirect_url?: string;
  store_name?: string;
  store_logo_url?: string;
  store_primary_color?: string;
  billing_interval_days?: number;
  checkout_url: string;
  pay_url?: string;
  detected_region?: string;
  fiat_providers?: PublicFiatProviderDTO[];
  expires_at: string;
  paid_at?: string;
  created_at: string;
}

export interface PaymentLinkDTO {
  id: string;
  slug: string;
  title: string;
  description: string;
  amount_usd: string;
  amount_units: string;
  redirect_url: string;
  store_id?: string;
  store_name?: string;
  store_logo_url?: string;
  store_primary_color?: string;
  billing_interval_days?: number;
  currency?: string;
  fiat_amount?: string;
  active: boolean;
  url: string;
  requires_license_domain?: boolean;
  requires_email?: boolean;
  created_at: string;
}

export interface SSEStatusEvent {
  event: string;
  order_id: string;
  status: 'pending' | 'confirming' | 'paid' | 'expired';
  amount_usd: string;
  received_usd: string;
  paid_chain_id?: string;
  paid_token?: string;
  paid_tx_hash?: string;
  confirmations?: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AdminSettingsDTO {
  brand_name: string;
  brand_logo_url: string;
  brand_primary_color: string;
  support_url?: string;
  api_key_prefix: string;
  webhook_url: string;
  webhook_secret: string;
  smtp_host: string;
  smtp_port: string;
  smtp_user: string;
  smtp_from: string;
  smtp_has_password: boolean;
  onramp_provider: string;
  onramp_api_key: string;
  onramp_has_secret: boolean;
  telegram_has_token?: boolean;
  telegram_chat_id?: string;
  discord_webhook_url?: string;
  tron_address?: string;
  solana_address?: string;
  receive_mode: 'xpub' | 'address';
  static_address: string;
  xpub_masked: string;
  usdc_discount_percent?: string;
  show_landing?: boolean;
  flags: FeatureFlags;
}

export interface WebhookDeliveryDTO {
  id: string;
  order_id: string;
  event_type: string;
  target_url: string;
  status: 'pending' | 'delivered' | 'failed';
  attempt_count: number;
  max_attempts: number;
  last_http_code: number;
  last_error: string;
  created_at: string;
}

export interface WebhookTestResultDTO {
  target_url: string;
  success: boolean;
  http_code: number;
  duration_ms: number;
  signature: string;
  error?: string;
}

export interface ProLicenseStatusDTO {
  activated: boolean;
  claims?: {
    edition: string;
    email: string;
    domain: string;
    iat: number;
    exp?: number;
  };
  pubkey: string;
}

export interface ProStoreDTO {
  id: string;
  slug: string;
  name: string;
  logo_url: string;
  primary_color: string;
  webhook_url: string;
  epay_secret: string;
  created_at: string;
}

export interface ProProductKeyDTO {
  id: string;
  payment_link_id: string;
  license_key: string;
  order_id: string;
  assigned_at?: string;
  created_at: string;
}

export interface ProSubscriptionDTO {
  id: string;
  customer_email: string;
  plan_title: string;
  amount_usd: string;
  interval_days: number;
  status: string;
  next_billing_at: string;
  last_renewal_order_id: string;
  last_renewal_url: string;
  created_at: string;
}

export interface ProFulfillmentDTO {
  paid: boolean;
  license_key: string;
  receipt_url?: string;
}

export const api = {
  getSetupStatus: () => request<SetupStatus>('/api/setup/status'),
  validateXPub: (xpub: string) =>
    request<{ valid: boolean; preview_addresses: string[] }>('/api/setup/validate-xpub', {
      method: 'POST',
      body: JSON.stringify({ xpub }),
    }),
  completeSetup: (payload: {
    admin_password: string;
    receive_mode: 'xpub' | 'address';
    static_address?: string;
    xpub?: string;
    brand_name: string;
    chains: { chain_id: string; enabled: boolean; rpc_urls?: string[] }[];
  }) =>
    request<{ setup_completed: boolean; api_key: string; webhook_secret: string }>(
      '/api/setup/complete',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getPublicConfig: () => request<PublicConfig>('/api/v1/public/config'),
  getPublicLink: (slug: string) =>
    request<PaymentLinkDTO>(`/api/v1/public/links/${encodeURIComponent(slug)}?_t=${Date.now()}`),
  checkoutPublicLink: (slug: string, payload?: { email?: string; domain?: string; locale?: string }) =>
    request<OrderDTO>(`/api/v1/public/links/${encodeURIComponent(slug)}/checkout`, {
      method: 'POST',
      body: payload ? JSON.stringify(payload) : undefined,
    }),
  getPublicOrder: (id: string) => request<OrderDTO>(`/api/v1/public/orders/${encodeURIComponent(id)}`),
  getOrderOnRampURL: (id: string, chainId: string, token: string) =>
    request<{ provider: string; url: string }>(
      `/api/v1/public/orders/${encodeURIComponent(id)}/onramp?chain_id=${encodeURIComponent(chainId)}&token=${encodeURIComponent(token)}`
    ),
  saveOrderRenewalEmail: (id: string, email: string) =>
    request<{ renewal_email: string }>(`/api/v1/public/orders/${encodeURIComponent(id)}/renewal-email`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyOrderTx: (id: string, chainId: string, txHash: string) =>
    request<{ verified: boolean; message: string; order: OrderDTO }>(
      `/api/v1/public/orders/${encodeURIComponent(id)}/verify-tx`,
      {
        method: 'POST',
        body: JSON.stringify({ chain_id: chainId, tx_hash: txHash }),
      }
    ),
  createFiatCheckout: (id: string, providerId: string, paymentSubMethod?: string) =>
    request<FiatCheckoutResultDTO>(
      `/api/v1/public/orders/${encodeURIComponent(id)}/fiat-checkout`,
      {
        method: 'POST',
        body: JSON.stringify({
          provider_id: providerId,
          payment_sub_method: paymentSubMethod || '',
        }),
      }
    ),

  // Admin API
  adminListProviders: () => request<AdminProvidersResponse>('/admin/api/providers'),
  adminUpdateProvider: (
    id: string,
    payload: { enabled: boolean; sandbox: boolean; values: Record<string, string> }
  ) =>
    request<AdminProvidersResponse>(`/admin/api/providers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminMe: () => request<{ authenticated: boolean; flags: FeatureFlags }>('/admin/api/me'),
  adminCheckUpdate: (refresh = false) =>
    request<UpdateCheckDTO>(`/admin/api/update-check${refresh ? '?refresh=1' : ''}`),
  adminLogin: async (password: string, totpCode?: string): Promise<{ authenticated?: boolean; requires_2fa?: boolean; error?: string }> => {
    const res = await fetch('/admin/api/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, totp_code: totpCode || '' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data.requires_2fa) {
        return { authenticated: false, requires_2fa: true, error: data.error || '請輸入 2FA 驗證碼' };
      }
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  },
  adminLogout: () => request<{ authenticated: boolean }>('/admin/api/logout', { method: 'POST' }),
  adminListOrders: (params?: { q?: string; status?: string; chain?: string; limit?: number; offset?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.status && params.status !== 'all') sp.set('status', params.status);
    if (params?.chain && params.chain !== 'all') sp.set('chain', params.chain);
    if (params?.limit) sp.set('limit', String(params.limit));
    if (params?.offset) sp.set('offset', String(params.offset));
    const qs = sp.toString();
    return request<{
      orders: OrderDTO[];
      total: number;
      limit: number;
      offset: number;
      stats?: {
        today_usd: string;
        today_count: number;
        last_7d_usd: string;
        last_7d_count: number;
        last_30d_usd: string;
        last_30d_count: number;
        total_usd: string;
        total_paid_count: number;
      };
    }>(`/admin/api/orders${qs ? `?${qs}` : ''}`);
  },
  adminOrderWebhooks: (id: string) =>
    request<{ deliveries: WebhookDeliveryDTO[] }>(`/admin/api/orders/${encodeURIComponent(id)}/webhooks`),
  adminRetryWebhook: (id: string) =>
    request<{ status: string }>(`/admin/api/webhooks/${encodeURIComponent(id)}/retry`, { method: 'POST' }),
  adminRPCHealth: () =>
    request<{
      results: {
        chain_id: string;
        name: string;
        rpc_url: string;
        ok: boolean;
        latency_ms: number;
        block_height?: number;
        error?: string;
      }[];
    }>('/admin/api/rpc/health'),
  admin2FAStatus: () => request<{ enabled: boolean }>('/admin/api/2fa/status'),
  admin2FASetup: () => request<{ secret: string; otpauth_uri: string }>('/admin/api/2fa/setup', { method: 'POST' }),
  admin2FAEnable: (code: string) =>
    request<{ enabled: boolean }>('/admin/api/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  admin2FADisable: (payload: { password?: string; code?: string }) =>
    request<{ enabled: boolean }>('/admin/api/2fa/disable', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminMarkOrderPaid: (id: string, txHash?: string) =>
    request<OrderDTO>(`/admin/api/orders/${encodeURIComponent(id)}/mark-paid`, {
      method: 'POST',
      body: JSON.stringify({ tx_hash: txHash || '' }),
    }),
  adminListLinks: () => request<{ links: PaymentLinkDTO[] }>('/admin/api/links'),
  adminCreateLink: (payload: {
    slug: string;
    title: string;
    description?: string;
    amount_usd: string;
    redirect_url?: string;
    store_id?: string;
    billing_interval_days?: number;
    currency?: string;
  }) =>
    request<PaymentLinkDTO>('/admin/api/links', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateLink: (
    id: string,
    payload: Partial<{
      title: string;
      amount_usd: string;
      currency: string;
      redirect_url: string;
      store_id: string;
      billing_interval_days: number;
      active: boolean;
    }>
  ) =>
    request<PaymentLinkDTO>(`/admin/api/links/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteLink: (id: string) =>
    request<void>(`/admin/api/links/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminListChains: () => request<{ chains: AdminChainConfig[] }>('/admin/api/chains'),
  adminUpdateChain: (
    chainId: string,
    payload: { enabled?: boolean; rpc_urls?: string[]; required_confirmations?: number }
  ) =>
    request<AdminChainConfig>(`/admin/api/chains/${encodeURIComponent(chainId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminGetSettings: () => request<AdminSettingsDTO>('/admin/api/settings'),
  adminUpdateSettings: (
    payload: Partial<{
      brand_name: string;
      brand_logo_url: string;
      brand_primary_color: string;
      support_url: string;
      webhook_url: string;
      smtp_host: string;
      smtp_port: string;
      smtp_user: string;
      smtp_pass: string;
      smtp_from: string;
      onramp_provider: string;
      onramp_api_key: string;
      onramp_secret_key: string;
      telegram_bot_token: string;
      telegram_chat_id: string;
      discord_webhook_url: string;
      tron_address: string;
      solana_address: string;
    }>
  ) =>
    request<AdminSettingsDTO>('/admin/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminTestSMTP: (to: string) =>
    request<{ sent: boolean }>('/admin/api/settings/test-smtp', {
      method: 'POST',
      body: JSON.stringify({ to }),
    }),
  adminRotateAPIKey: () =>
    request<{ api_key: string; api_key_prefix: string }>('/admin/api/settings/rotate-api-key', {
      method: 'POST',
    }),
  adminUpdateXPub: (xpub: string) =>
    request<{ receive_mode: 'xpub'; xpub_masked: string; generation: number; preview_addresses: string[] }>(
      '/admin/api/settings/xpub',
      {
        method: 'PUT',
        body: JSON.stringify({ xpub }),
      }
    ),
  adminUpdateStaticAddress: (static_address: string) =>
    request<{ receive_mode: 'address'; static_address: string }>('/admin/api/settings/static-address', {
      method: 'PUT',
      body: JSON.stringify({ static_address }),
    }),
  adminUpdatePassword: (current_password: string, new_password: string) =>
    request<{ updated: boolean }>('/admin/api/settings/password', {
      method: 'PUT',
      body: JSON.stringify({ current_password, new_password }),
    }),
  adminTestWebhook: (url?: string) =>
    request<WebhookTestResultDTO>('/admin/api/webhooks/test', {
      method: 'POST',
      body: JSON.stringify({ url: url || '' }),
    }),
  adminListWebhookDeliveries: () =>
    request<{ deliveries: WebhookDeliveryDTO[] }>('/admin/api/webhooks/deliveries'),
  adminTestNotification: () =>
    request<{ ok: boolean }>('/admin/api/notifications/test', { method: 'POST' }),

  // Pro API (only active in -tags pro builds)
  proGetFulfillment: (orderId: string) =>
    request<ProFulfillmentDTO>(`/api/v1/pro/orders/${encodeURIComponent(orderId)}/fulfillment`),
  proGetLicense: () => request<ProLicenseStatusDTO>('/admin/api/pro/license'),
  proActivateLicense: (license_key: string) =>
    request<ProLicenseStatusDTO>('/admin/api/pro/license', {
      method: 'POST',
      body: JSON.stringify({ license_key }),
    }),
  proListStores: () => request<{ stores: ProStoreDTO[] }>('/admin/api/pro/stores'),
  proCreateStore: (payload: { slug: string; name: string; logo_url?: string; primary_color?: string; webhook_url?: string }) =>
    request<ProStoreDTO>('/admin/api/pro/stores', { method: 'POST', body: JSON.stringify(payload) }),
  proUpdateStore: (id: string, payload: { name: string; logo_url?: string; primary_color?: string; webhook_url?: string }) =>
    request<ProStoreDTO>(`/admin/api/pro/stores/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  proRotateStoreEPaySecret: (id: string) =>
    request<ProStoreDTO>(`/admin/api/pro/stores/${encodeURIComponent(id)}/rotate-epay-secret`, { method: 'POST' }),
  proDeleteStore: (id: string) =>
    request<void>(`/admin/api/pro/stores/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  proListKeys: (params?: { payment_link_id?: string; status?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.payment_link_id && params.payment_link_id !== 'all') {
      sp.set('payment_link_id', params.payment_link_id);
    }
    if (params?.status && params.status !== 'all') {
      sp.set('status', params.status);
    }
    if (params?.q?.trim()) {
      sp.set('q', params.q.trim());
    }
    const qs = sp.toString();
    return request<{ keys: ProProductKeyDTO[]; total?: number; available?: number; assigned?: number }>(
      `/admin/api/pro/keys${qs ? `?${qs}` : ''}`
    );
  },
  proImportKeys: (payment_link_id: string, keys: string[]) =>
    request<{ imported: number }>('/admin/api/pro/keys', {
      method: 'POST',
      body: JSON.stringify({ payment_link_id, keys }),
    }),
  proBulkDeleteKeys: (payload: { ids?: string[]; clear_unassigned_link_id?: string }) =>
    request<{ deleted: number }>('/admin/api/pro/keys/bulk-delete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  proBulkReassignKeys: (ids: string[], payment_link_id: string) =>
    request<{ updated: number }>('/admin/api/pro/keys/bulk-reassign', {
      method: 'POST',
      body: JSON.stringify({ ids, payment_link_id }),
    }),
  proDeleteKey: (id: string) =>
    request<void>(`/admin/api/pro/keys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  proListSubscriptions: () => request<{ subscriptions: ProSubscriptionDTO[] }>('/admin/api/pro/subscriptions'),
  proCreateSubscription: (payload: {
    customer_email: string;
    plan_title: string;
    amount_usd: string;
    interval_days: number;
  }) =>
    request<ProSubscriptionDTO>('/admin/api/pro/subscriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  proCreateRenewal: (id: string) =>
    request<{ order_id: string; checkout_url: string }>(`/admin/api/pro/subscriptions/${encodeURIComponent(id)}/renew`, {
      method: 'POST',
    }),
  proDeleteSubscription: (id: string) =>
    request<void>(`/admin/api/pro/subscriptions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
