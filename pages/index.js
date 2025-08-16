import dynamic from 'next/dynamic'
const ProstoDeloApp = dynamic(() => import('../components/ProstoDeloApp'), { ssr: false })

export default function Home() {
  return <ProstoDeloApp />
}
