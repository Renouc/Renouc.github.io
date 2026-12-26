const paths = {
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  external: 'M5 19 19 5M7 5h12v12',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  shuffle:
    'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  up: 'M12 20V4m-7 7 7-7 7 7',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon: 'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',
  github:
    'M9 22v-3c-3.2.9-4.2-1.5-4.2-1.5-.5-1.5-1.8-1.6-1.8-1.6m12 6.1v-3.5c0-1-.25-1.8-.8-2.3 3.5-.4 6.8-1.6 6.8-7a5.5 5.5 0 0 0-1.6-3.9 5 5 0 0 0-.1-3.3s-1.4-.45-4.4 1a14 14 0 0 0-5.8 0C6 1.55 4.7 2 4.7 2a5 5 0 0 0-.1 3.3A5.5 5.5 0 0 0 3 9.2c0 5.4 3.3 6.6 6.8 7-.55.5-.8 1.3-.8 2.3v1',
  down: 'm6 9 6 6 6-6',
};
export default function Icon({
  name,
  size = 20,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
