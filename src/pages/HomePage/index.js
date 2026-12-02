import React from 'react'
import intl from 'react-intl-universal'
import { Link } from 'react-router-dom'

import { Container, Item } from '../../components/Grid/styles'
import { DetachedFab, DetachedText } from './styles'
import IconBot from '../../components/Icons/Bot'
import IconOnline from '../../components/Icons/Online'
import IconPeople from '../../components/Icons/People'

const HomePage = () => (
    <Container column center alignItems="center">
        <header style={{ maxWidth: 480, padding: "16px 20px 0" }}>
            <h1>Surf King</h1>
            <p>A surfing-themed board game. Play locally, challenge online bots or invite friends to a private match.</p>
        </header>
        <Item>
            <DetachedFab variant="extended" color="primary" component={Link} role="link" to="/online">
                <IconOnline />
                <DetachedText>{intl.get('home.online')}</DetachedText>
            </DetachedFab>
        </Item>
        <Item>
            <DetachedFab variant="extended" color="secondary" component={Link} role="link" to="/ai">
                <IconBot />
                <DetachedText>{intl.get('home.game_vs_ai')}</DetachedText>
            </DetachedFab>
        </Item>
        <Item>
            <DetachedFab variant="extended" component={Link} role="link" to="/local">
                <IconPeople />
                <DetachedText>{intl.get('home.local')}</DetachedText>
            </DetachedFab>
        </Item>
        <Item>
            <DetachedFab variant="extended" component={Link} role="link" to="/obstacles">
                <DetachedText>{intl.get('home.obstacles')}</DetachedText>
            </DetachedFab>
        </Item>
        <Item>
            <DetachedFab variant="extended" component={Link} role="link" to="/customize">
                <DetachedText>Criar o meu surfista</DetachedText>
            </DetachedFab>
        </Item>
        <Item>
            <DetachedFab variant="extended" component={Link} role="link" to="/animations">
                <DetachedText>Animation studio</DetachedText>
            </DetachedFab>
        </Item>
        <footer style={{ padding: '16px 20px 24px' }}>
            <nav aria-label="Legal information" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 20 }}>
                <a href="/privacy">Privacy Policy</a>
                <a href="/terms">Terms of Service</a>
            </nav>
        </footer>
    </Container>
)

export default HomePage
