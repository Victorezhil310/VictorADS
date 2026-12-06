import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CustomerSupportChat from '@/components/CustomerSupportChat';
import { AuthProvider } from '@/components/AuthContext';

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || 'ca-pub-6751037211810646';
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-VHE5V0VJRB';
const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || 'uBcYkVShNH4xBS6Vhbt-F3dVAKaKWceQNek2H_dFrjs';
const ADMOB_APP_ID = process.env.NEXT_PUBLIC_ADMOB_APP_ID || 'ca-app-pub-3286584236618316~4754896558';

export const metadata = {
  title: 'VictorADS | Watch & Earn Station & Free Digital Utilities',
  description: 'Watch rewarded sponsor ads to earn cash & gift cards while accessing free browser digital utilities on VictorADS.',
  keywords: ['watch and earn', 'rewarded ads', 'free online tools', 'image to pdf', 'qr code generator', 'link analyzer', 'digital utilities'],
  authors: [{ name: 'VictorADS Team' }],
  metadataBase: new URL('https://victorads.vercel.app'),
  openGraph: {
    title: 'VictorADS | Watch & Earn Rewards & Digital Life Tools',
    description: 'Watch rewarded ads, monetize idle bandwidth safely, and use free privacy-first browser tools on VictorADS.',
    url: 'https://victorads.vercel.app',
    siteName: 'VictorADS',
    locale: 'en_US',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
  other: {
    'application-name': 'VictorADS',
    'app-identifier': 'com.victorezhil.victorads',
    'mobile-web-app-capable': 'yes',
    ...(GOOGLE_SITE_VERIFICATION ? { 'google-site-verification': GOOGLE_SITE_VERIFICATION } : {}),
    ...(ADSENSE_CLIENT ? { 'google-adsense-account': ADSENSE_CLIENT } : {}),
    ...(ADMOB_APP_ID ? { 'admob-app-id': ADMOB_APP_ID } : {}),
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Google AdSense Auto Ads & Display Script (loaded when configured via env) */}
        {ADSENSE_CLIENT && (
          <>
            <script
              async
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
              crossOrigin="anonymous"
            />
            <meta name="google-adsense-account" content={ADSENSE_CLIENT} />
          </>
        )}

        {GOOGLE_SITE_VERIFICATION && (
          <meta name="google-site-verification" content={GOOGLE_SITE_VERIFICATION} />
        )}

        {/* Google Analytics gtag.js Snippet */}
        {GA_ID && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${GA_ID}', {
                    page_path: window.location.pathname,
                  });
                `,
              }}
            />
          </>
        )}
      </head>
      <body>
        <AuthProvider>
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
            <Navbar />
            <main style={{ flex: 1 }}>
              {children}
            </main>
            <CustomerSupportChat />
            <Footer />
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
