export function MintrailLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-zinc-950 dark:fill-white" />
      <path
        d="M8.5 22V10.5L16 17.2L23.5 10.5V22"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-white dark:text-zinc-950"
      />
      <path
        d="M8.5 24.5H23.5"
        stroke="#10B981"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChainIcon({ chainId, className = 'h-5 w-5' }: { chainId: string; className?: string }) {
  const id = (chainId || '').toLowerCase();

  if (id.includes('base')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#0052FF" />
        <path
          d="M12.02 18.2C15.46 18.2 18.25 15.42 18.25 12C18.25 8.58 15.46 5.8 12.02 5.8C8.76 5.8 6.08 8.31 5.82 11.5H14.1V12.5H5.82C6.08 15.69 8.76 18.2 12.02 18.2Z"
          fill="white"
        />
      </svg>
    );
  }

  if (id.includes('arbitrum')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#213147" />
        <path d="M12 4.5L18.5 8.25V15.75L12 19.5L5.5 15.75V8.25L12 4.5Z" stroke="#28A0F0" strokeWidth="1.6" />
        <path d="M9.5 15.5L12.6 8.8H14.2L11.1 15.5H9.5Z" fill="white" />
        <path d="M13 15.5L14.8 11.6L16.3 15.5H14.7L14.2 14.1L13.6 15.5H13Z" fill="#28A0F0" />
      </svg>
    );
  }

  if (id.includes('polygon')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#7B3FE4" />
        <path
          d="M15.4 9.5L12.9 8.05C12.35 7.73 11.65 7.73 11.1 8.05L8.6 9.5C8.05 9.82 7.7 10.42 7.7 11.05V13.95C7.7 14.58 8.05 15.18 8.6 15.5L11.1 16.95C11.65 17.27 12.35 17.27 12.9 16.95L15.4 15.5C15.95 15.18 16.3 14.58 16.3 13.95V11.05C16.3 10.42 15.95 9.82 15.4 9.5Z"
          stroke="white"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id.includes('bsc') || id.includes('bnb')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#F0B90B" />
        <path
          d="M12 6.2L14.4 8.6L16.1 6.9L12 2.8L7.9 6.9L9.6 8.6L12 6.2ZM6.2 12L7.9 10.3L6.2 8.6L4.5 10.3L6.2 12ZM12 17.8L9.6 15.4L7.9 17.1L12 21.2L16.1 17.1L14.4 15.4L12 17.8ZM17.8 12L19.5 10.3L17.8 8.6L16.1 10.3L17.8 12ZM14.1 12L12 9.9L9.9 12L12 14.1L14.1 12Z"
          fill="white"
        />
      </svg>
    );
  }

  if (id.includes('tron')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#EF0027" />
        <path
          d="M6.5 6.8L17.6 8.9L12.1 18.2L6.5 6.8ZM9.1 8.4L12.2 15.1L15.3 9.7L9.1 8.4Z"
          fill="white"
        />
      </svg>
    );
  }

  if (id.includes('solana')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#18181B" />
        <path d="M7.2 8.4H16.2L17.4 7H8.4L7.2 8.4Z" fill="#14F195" />
        <path d="M7.2 12.7H16.2L17.4 11.3H8.4L7.2 12.7Z" fill="#00C2FF" />
        <path d="M8.4 17H17.4L16.2 15.6H7.2L8.4 17Z" fill="#9945FF" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#52525B" />
      <path d="M12 5.5L16.5 12L12 14.8L7.5 12L12 5.5Z" fill="white" />
      <path d="M12 18.5L16.5 13.2L12 16L7.5 13.2L12 18.5Z" fill="#D4D4D8" />
    </svg>
  );
}

export function TokenIcon({ symbol, className = 'h-5 w-5' }: { symbol: string; className?: string }) {
  const sym = (symbol || '').toUpperCase();

  if (sym === 'USDT') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="11" fill="#26A17B" />
        <path
          d="M7.5 7.8H16.5V9.9H13.2V11.3C15.4 11.45 17 11.95 17 12.55C17 13.15 15.4 13.65 13.2 13.8V17.4H10.8V13.8C8.6 13.65 7 13.15 7 12.55C7 11.95 8.6 11.45 10.8 11.3V9.9H7.5V7.8Z"
          fill="white"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#2775CA" />
      <circle cx="12" cy="12" r="7.5" stroke="white" strokeWidth="1.4" strokeDasharray="16 5" />
      <path
        d="M12 7.4V16.6M13.9 9.7C13.9 8.9 13.05 8.4 12 8.4C10.95 8.4 10.1 8.9 10.1 9.7C10.1 10.5 10.95 10.95 12 11.2C13.05 11.45 13.9 11.9 13.9 12.8C13.9 13.7 13.05 14.3 12 14.3C10.95 14.3 10.1 13.7 10.1 12.9"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Composite badge showing stablecoin icon with network badge overlaid at bottom-right.
 */
export function TokenChainBadge({
  token,
  chainId,
  size = 'md',
}: {
  token: string;
  chainId: string;
  size?: 'sm' | 'md';
}) {
  const mainClass = size === 'sm' ? 'h-6 w-6' : 'h-8 w-8';
  const subClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center">
      <TokenIcon symbol={token} className={mainClass} />
      <span className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-white dark:ring-zinc-950">
        <ChainIcon chainId={chainId} className={subClass} />
      </span>
    </span>
  );
}
