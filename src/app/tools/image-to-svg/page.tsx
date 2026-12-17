import { redirect } from 'next/navigation';

export default function ImageToSvgRedirectPage() {
  redirect('/tools/image-tools?mode=svg');
}
