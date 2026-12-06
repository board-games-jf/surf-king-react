import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { Action, HeaderAction, Panel, TextField, Notice, StatusBadge } from './CoastalPrimitives'
import { LightThemeIcon, SunsetThemeIcon } from './CoastalThemeIcons'
import LanguagePicker, { localeOptions } from './CoastalLanguagePicker'

test('shared actions preserve native button semantics and selected/disabled states', () => {
    const onClick = jest.fn()
    const { rerender } = render(<Action tone="secondary" aria-pressed={true} onClick={onClick}>Select</Action>)
    const button = screen.getByRole('button', { name: 'Select' })
    expect(button).toHaveClass('sk-next-action', 'sk-next-action--secondary')
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<Action disabled onClick={onClick}>Select</Action>)
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
})

test('compact header action reuses Action and retains its accessible name', () => {
    const Icon = props => <svg {...props}/>
    render(<HeaderAction compact icon={Icon} label="Sunset" aria-pressed={true}/>)
    const button = screen.getByRole('button', { name: 'Sunset' })
    expect(button).toHaveClass('sk-next-action', 'sk-next-header-action--icon')
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(button).not.toHaveTextContent('Sunset')
})

test('field, panel, notice and badge retain semantic markup and shared styling hooks', () => {
    const onChange = jest.fn()
    render(<Panel><TextField label="Nickname" maxLength={24} onChange={onChange}/><Notice as="p" role="status">Waiting</Notice><StatusBadge alert>Reconnecting</StatusBadge></Panel>)
    const input = screen.getByRole('textbox', { name: 'Nickname' })
    expect(input).toHaveAttribute('maxlength', '24')
    expect(input.closest('label')).toHaveClass('sk-next-field')
    expect(input.closest('section')).toHaveClass('sk-next-panel')
    fireEvent.change(input, { target: { value: 'Surfer' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveClass('sk-next-notice')
    expect(screen.getByText('Reconnecting')).toHaveClass('sk-next-chip', 'sk-next-chip--alert')
})

test('language picker preserves native select, five autonyms and controlled changes', () => {
    const onChange = jest.fn()
    const { rerender } = render(<LanguagePicker locale="en" label="Language" onChange={onChange}/>)
    const picker = screen.getByRole('combobox', { name: 'Language' })
    expect(screen.getAllByRole('option').map(option => [option.value, option.textContent])).toEqual(localeOptions)
    expect(localeOptions.map(([code]) => code)).toEqual(['en', 'pt-PT', 'pt-BR', 'fr', 'es'])
    fireEvent.change(picker, { target: { value: 'pt-PT' } })
    expect(onChange).toHaveBeenCalledWith('pt-PT')
    rerender(<LanguagePicker locale="pt-PT" label="Language" onChange={onChange} disabled/>)
    expect(picker).toHaveValue('pt-PT')
    expect(picker).toBeDisabled()
})

test('shared theme icons preserve decorative semantics and the selected theme', () => {
    const change = jest.fn()
    render(<><HeaderAction icon={LightThemeIcon} label="Light" aria-pressed={true}/>
        <HeaderAction icon={SunsetThemeIcon} label="Sunset" aria-pressed={false} onClick={() => change('dark')}/></>)
    for(const [label,icon] of [['Light','light'],['Sunset','sunset']]){
        const svg = screen.getByRole('button',{name:label}).querySelector('svg')
        expect(svg).toHaveAttribute('data-theme-icon',icon)
        expect(svg).toHaveAttribute('aria-hidden','true')
    }
    fireEvent.click(screen.getByRole('button',{name:'Sunset'}))
    expect(change).toHaveBeenCalledWith('dark')
})
