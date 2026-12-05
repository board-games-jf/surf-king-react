import React from 'react'
import { useReviewTheme } from '../../preview/ReviewTheme'

// The static files are the real documents served by the hosted allowlist.
// The iframe keeps their no-script presentation and CSS independent of React.
function LegalReview({ document = 'privacy' }) {
    const [theme] = useReviewTheme()
    return <iframe title={document === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
        src={'./' + document + '/index.html'}
        style={{ display: 'block', width: '100%', height: '100dvh', border: 0, colorScheme: theme }}/>
}
export default { title: 'Screens/Legal', component: LegalReview, parameters: { layout: 'fullscreen',
    docs: { description: { component: 'The exact public static legal documents and their shared stylesheet. No app, auth or provider requests are initialized. The English draft text still requires operator review; the global theme previews browser color-scheme preference.' } } } }
export const Privacy = { name: 'Privacy policy' }
export const Terms = { name: 'Terms of service', args: { document: 'terms' } }
