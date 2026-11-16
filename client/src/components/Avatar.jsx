// Profile picture, or the user's initials when there is no picture.
export default function Avatar({ name, src, size = 72 }) {
  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return src ? (
    <img className="avatar" src={src} alt={`${name}'s profile`} style={{ width: size, height: size }} />
  ) : (
    <div className="avatar avatar-initials" style={{ width: size, height: size, fontSize: size / 2.6 }} aria-hidden="true">
      {initials}
    </div>
  );
}
