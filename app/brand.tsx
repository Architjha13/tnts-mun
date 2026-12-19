export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={"brandLogo " + className}>
      <img
        src="/images/tnts-logo.webp"
        alt="TNTS MUN"
        width="1043"
        height="1043"
        decoding="sync"
      />
    </span>
  );
}
