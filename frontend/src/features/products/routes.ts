export const LIST_PATH = '/produtos'
export const CREATE_PATH = '/produtos/novo'

/** Sent to the create page so "Fechar" and "Salvar" return to the list as it was (search, page, order). */
export interface CreatePageState {
  listSearch?: string
}
