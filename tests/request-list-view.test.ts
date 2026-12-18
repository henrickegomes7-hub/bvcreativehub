import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SolicitacoesView } from '../src/components/solicitacoes/SolicitacoesView.js';

const noop = () => {};
function render(pending: boolean, failed: boolean) {
  return renderToStaticMarkup(React.createElement(SolicitacoesView, {
    users: [], onDelegated: noop, onDuplicate: noop,
    pending, failed, requests: [], total: 0, departments: [], isAdmin: true,
    currentUserRole: 'admin', currentUserId: 'test', canCreate: false,
    filters: { attention: 'critical', status: 'all', sort: 'oldest' },
    searchQuery: 'campanha', onSearchChange: noop, onFiltersChange: noop,
    onSelectRequest: noop, onEditRequest: noop, onDeleteRequest: noop, onOpenNewRequest: noop,
  }));
}

test('staff can identify and remove active filters with the mobile panel closed', () => {
  const html = render(false, false);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /Remover filtro: Prazos em risco/);
  assert.match(html, /Remover filtro: Busca: campanha/);
  assert.match(html, /Remover filtro: Mais antigas primeiro/);
  assert.match(html, /Categoria/);
  assert.match(html, /Nenhuma demanda encontrada/);
});

test('loading and failed queries do not announce empty results', () => {
  assert.match(render(true, false), /Buscando demandas/);
  assert.match(render(true, true), /Fila indisponível/);
  assert.doesNotMatch(render(true, false) + render(true, true) + render(false, true), /Nenhuma demanda encontrada/);
});
