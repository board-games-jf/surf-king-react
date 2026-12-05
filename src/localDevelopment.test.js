import { isLocalDevelopment } from './localDevelopment'
test.each(['localhost','127.0.0.1','[::1]'])('local development only on %s', hostname => {
    expect(isLocalDevelopment({ NODE_ENV: 'development' }, { hostname })).toBe(true)
    expect(isLocalDevelopment({ NODE_ENV: 'production' }, { hostname })).toBe(false)
})
test('public and test builds do not offer local play', () => {
    expect(isLocalDevelopment({ NODE_ENV: 'development' }, { hostname: 'example.com' })).toBe(false)
    expect(isLocalDevelopment({ NODE_ENV: 'test' }, { hostname: 'localhost' })).toBe(false)
})
