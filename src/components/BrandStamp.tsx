/** Navy DF keyhole stamp from the @DeClassFeed brand assets. */
export function BrandStamp({
  size = 44,
  className = '',
  title = 'Declass Feed',
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/df-stamp.png"
      width={size}
      height={size}
      alt={title}
      className={`rounded-full ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
