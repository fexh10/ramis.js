import Image from 'next/image';
import logo from '../../assets/logo.png';

export function Brand() {
  return (
    <Image
      src={logo}
      alt="Ramis.js"
      unoptimized
      className="h-10 w-auto brightness-[2.4] sm:h-12"
    />
  );
}
