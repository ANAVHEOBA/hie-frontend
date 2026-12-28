import type { JSX } from 'solid-js';

// Paths lifted from XPlace's shared icon sprite (see reference/xplace-hero-calc).
// Rendered once near the app root; everything else references symbols via <use>.
export function IconSprite() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <symbol id="icon-rate" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="16" fill="white" />
        <path
          d="M2.41391 0.583333C2.41392 0.261167 2.67508 -1.33509e-05 2.99724 5.11867e-10C3.31938 3.40801e-05 3.58058 0.261191 3.58058 0.583333L3.58014 9.2309L4.99855 7.81293C5.22638 7.58516 5.59586 7.5851 5.82363 7.81293C6.05137 8.04076 6.05141 8.41025 5.82363 8.63802L3.40914 11.0516C3.18138 11.2792 2.81225 11.2792 2.58448 11.0516L0.170854 8.63802C-0.0569515 8.41022 -0.0569515 8.04074 0.170854 7.81293C0.398644 7.58521 0.767718 7.58521 0.995507 7.81293L2.41348 9.2309L2.41391 0.583333Z"
          transform="translate(16.423219 10.389649)"
          fill="#1B1B1B"
        />
        <path
          d="M2.41391 10.6393L2.41391 1.99132L0.995507 3.41016C0.767727 3.63783 0.398634 3.63783 0.170854 3.41016C-0.0569518 3.18235 -0.0569511 2.81288 0.170854 2.58507L2.58492 0.171007C2.69432 0.0615995 2.84295 -1.17603e-05 2.99768 1.68377e-09C3.15234 5.64219e-05 3.30065 0.0616226 3.41 0.171007L5.82363 2.58507C6.05137 2.81287 6.05137 3.18238 5.82363 3.41016C5.59582 3.6379 5.22632 3.6379 4.99855 3.41016L3.58058 1.99175L3.58058 10.6393C3.58056 10.9614 3.31935 11.2226 2.99724 11.2227C2.67509 11.2226 2.41392 10.9615 2.41391 10.6393Z"
          transform="translate(9.585084 10.388673)"
          fill="#1B1B1B"
        />
      </symbol>
      <symbol id="icon-check" viewBox="0 0 16 16" fill="none">
        <path
          d="M3.3 8L6.3 11L12.7 4.5"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </symbol>
      <symbol id="icon-chevron" viewBox="0 0 16 16" fill="none">
        <path
          d="M3.68 6.76L8.16 11.24L12.64 6.76"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="square"
        />
      </symbol>
      <symbol id="icon-apple" viewBox="0 0 24 24" fill="none">
        <path
          d="M17.5172 12.5555C17.5078 10.957 18.232 9.75234 19.6945 8.86406C18.8766 7.69219 17.6391 7.04766 16.0078 6.92344C14.4633 6.80156 12.7734 7.82344 12.1547 7.82344C11.5008 7.82344 10.0055 6.96563 8.82891 6.96563C6.40078 7.00313 3.82031 8.90156 3.82031 12.7641C3.82031 13.9055 4.02891 15.0844 4.44609 16.2984C5.00391 17.8969 7.01484 21.8133 9.1125 21.75C10.2094 21.7242 10.9852 20.9719 12.4125 20.9719C13.7977 20.9719 14.5148 21.75 15.7383 21.75C17.8547 21.7195 19.6734 18.1594 20.2031 16.5563C17.3648 15.218 17.5172 12.6375 17.5172 12.5555ZM15.0539 5.40703C16.2422 3.99609 16.1344 2.71172 16.0992 2.25C15.0492 2.31094 13.8352 2.96484 13.1437 3.76875C12.382 4.63125 11.9344 5.69766 12.0305 6.9C13.1648 6.98672 14.2008 6.40313 15.0539 5.40703Z"
          fill="#1B1B1B"
        />
      </symbol>
      <symbol id="icon-play" viewBox="0 0 24 24" fill="none">
        <path
          d="M20.0556 13.7179C21.3148 12.9554 21.3148 11.0466 20.0556 10.2829L16.7842 8.30036L12.8887 12.0004L16.783 15.7004L20.0556 13.7179ZM15.6901 16.3629L11.9938 12.8504L4.03643 20.4129C4.28051 21.6991 5.68789 22.4254 6.83298 21.7316L15.6901 16.3629ZM4 18.7454V5.25411L11.0988 12.0004L4 18.7454ZM4.03643 3.58786L11.9938 11.1504L15.6901 7.63786L6.83298 2.26911C5.68789 1.57411 4.28051 2.30036 4.03643 3.58786Z"
          fill="#1B1B1B"
        />
      </symbol>
      <symbol id="icon-money-send" viewBox="0 0 56 56" fill="none">
        <rect width="56" height="56" rx="28" fill="url(#money-send-gradient)" />
        <path
          d="M18.4278 19.4399C18.6575 19.2055 19.0071 19.135 19.3096 19.2623L38.3096 27.2623C38.6062 27.3872 38.7992 27.678 38.7992 27.9998C38.7992 28.3217 38.6062 28.6124 38.3096 28.7373L19.3096 36.7373C19.0071 36.8647 18.6575 36.7941 18.4278 36.5597C18.1981 36.3253 18.1349 35.9742 18.2684 35.6743L21.6861 27.9998L18.2684 20.3254C18.1349 20.0255 18.1981 19.6744 18.4278 19.4399ZM20.5528 34.4769L34.0372 28.7998H23.0815L20.5528 34.4769ZM23.0815 27.1998H34.0372L20.5528 21.5222L23.0815 27.1998Z"
          fill="#FAFAFA"
        />
        <defs>
          <linearGradient
            id="money-send-gradient"
            x1="28"
            y1="0"
            x2="28"
            y2="56"
            gradientUnits="userSpaceOnUse"
          >
            <stop stop-color="#0A4FFF" />
            <stop offset="1" stop-color="#4386FD" />
          </linearGradient>
        </defs>
      </symbol>
      <symbol id="icon-passkey" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2a5 5 0 0 1 5 5v2.17a3 3 0 0 1 2 2.83v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6a3 3 0 0 1 2-2.83V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v2h6V7a3 3 0 0 0-3-3Zm0 9a1.75 1.75 0 0 0-.75 3.33V18.5a.75.75 0 0 0 1.5 0v-2.17A1.75 1.75 0 0 0 12 13Z"
          fill="currentColor"
        />
      </symbol>
    </svg>
  );
}

export function Icon(props: {
  name: 'rate' | 'check' | 'chevron' | 'passkey' | 'apple' | 'play';
  size?: number;
  class?: string;
}): JSX.Element {
  const size = () => props.size ?? 20;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size()}
      height={size()}
      class={props.class}
    >
      <use href={`#icon-${props.name}`} />
    </svg>
  );
}
