import 'flag-icons/css/flag-icons.min.css';

export default function Flag({ iso2, big = false }: { iso2: string; big?: boolean }) {
  if (big) {
    return <div className={`fi fi-${iso2} flag-big`} role="img" aria-label="Flag to identify" />;
  }
  return <span className={`fi fi-${iso2}`} />;
}
