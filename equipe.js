/* =========================================================================
   EQUIPE.JS (v3) — Classificação de funcionários, pausas e situação dos itens
   -------------------------------------------------------------------------
   1) Cada funcionário tem uma CLASSIFICAÇÃO (Serviços Gerais, Técnico...),
      escolhida no cadastro do funcionário.
   2) Ao cadastrar um setor, uma barra escolhe a classificação do serviço.
      Se ficar em "Automático", o sistema reconhece sozinho pelo nome e pelo
      checklist (as palavras são internas: ninguém precisa digitar nada).
   3) Funcionários veem todas as tarefas do local, mas só agem nas da sua área.
   4) Trabalho: Iniciar -> Pausar (com motivo) -> Retornar -> Finalizar.
   5) Cada item feito recebe uma situação: "Tudo certo" ou "Precisa de manutenção".
   6) Supervisor e cliente veem tempo de serviço, pausas (com motivo) e situações.
   7) O supervisor mantém a visão geral de clientes, funcionários e setores.
   ========================================================================= */
(function () {
  if (typeof DB === 'undefined' || typeof salvarDB !== 'function') {
    console.error('equipe.js: carregue este arquivo DEPOIS do script principal do index.html.');
    return;
  }

  /* ---------- classificações que já vêm prontas ---------- */
  const CLASSES_PADRAO = [
    { id: 'servicos-gerais', nome: 'Serviços Gerais', fixa: true },
    { id: 'tecnico', nome: 'Técnico', fixa: true }
  ];

  // reconhecimento automático (interno): início das palavras, sem acento
  const PALAVRAS_AUTO = {
    'servicos-gerais': ['limp', 'higien', 'repos', 'troc', 'varr', 'lav', 'aspir', 'encer', 'polir', 'polimento',
      'lixo', 'coleta', 'desinfe', 'sanitiz', 'banheiro', 'sanitario', 'vaso', 'pia', 'piso', 'vidro',
      'cozinha', 'carreg', 'descarreg', 'rodo', 'capin', 'jardin', 'podar', 'toalha', 'papel'],
    'tecnico': ['manuten', 'conserto', 'reparo', 'eletric', 'hidraul', 'encanament', 'vazament', 'condicionado',
      'refriger', 'gerador', 'instalac', 'tomada', 'fiacao', 'disjuntor', 'torneira', 'desentup', 'pintur',
      'reform', 'lampada', 'bomba', 'elevador', 'solda']
  };

  const MOTIVOS_PAUSA = [
    { v: 'urgencia', t: 'Urgência' },
    { v: 'lanche', t: 'Lanche' },
    { v: 'almoco', t: 'Almoço' },
    { v: 'banheiro', t: 'Banheiro' },
    { v: 'material', t: 'Falta de material' },
    { v: 'outro', t: 'Outro' }
  ];

  const SITUACOES = [
    { v: 'ok', t: '✔ Tudo certo' },
    { v: 'manutencao', t: '🔧 Precisa de manutenção' }
  ];

  /* ---------- utilitários ---------- */
  const norm = t => String(t == null ? '' : t)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const regexEscape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pad = n => String(n).padStart(2, '0');

  const fmtDur = ms => {
    const t = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return h ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
  };
  const fmtHora = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const motivoTexto = v => {
    const m = MOTIVOS_PAUSA.find(x => x.v === v);
    return m ? m.t : 'Motivo não informado';
  };

  const classes = () => DB.profissoes.filter(p => p.id !== 'supervisor');
  const nomeUsuario = id => {
    const u = DB.usuarios.find(x => x.id === id);
    return u ? u.nome : 'Colega';
  };
  const nomeProf = id => {
    const p = DB.profissoes.find(x => x.id === id);
    return p ? p.nome : '—';
  };
  const nomeCliente = id => {
    const c = DB.clientes.find(x => x.id === id);
    return c ? c.nome : 'Sem cliente';
  };
  const funcionariosDoCliente = clienteId =>
    DB.usuarios.filter(u => u.perfil === 'funcionario' && u.clienteId === clienteId);
  const tarefasAbertasDe = funcId =>
    DB.setores.filter(s => s.responsavelId === funcId && s.fimMs == null).length;

  /* ---------- pausas e tempo de serviço ---------- */
  const pausasDe = s => (Array.isArray(s.pausas) ? s.pausas : []);
  const pausaAberta = s => pausasDe(s).find(p => p.fimMs == null) || null;
  const totalPausasMs = (s, ate) =>
    pausasDe(s).reduce((t, p) => t + Math.max(0, (p.fimMs || ate) - p.inicioMs), 0);
  const tempoServicoMs = s => {
    if (s.inicioMs == null) return 0;
    const ate = s.fimMs || Date.now();
    return Math.max(0, ate - s.inicioMs - totalPausasMs(s, ate));
  };

  /* ---------- migração: dados antigos ganham os campos novos ---------- */
  (function migrar() {
    let mudou = false;
    if (!Array.isArray(DB.profissoes)) { DB.profissoes = []; mudou = true; }
    CLASSES_PADRAO.forEach(c => {
      if (!DB.profissoes.some(x => x.id === c.id)) { DB.profissoes.push({ id: c.id, nome: c.nome, fixa: true }); mudou = true; }
    });
    DB.profissoes.forEach(p => {
      if (p.id === 'servicos-gerais' && p.nome !== 'Serviços Gerais') { p.nome = 'Serviços Gerais'; mudou = true; }
    });
    DB.setores.forEach(s => {
      if (!('responsavelId' in s)) { s.responsavelId = null; mudou = true; }
      if (!('categoriaId' in s)) { s.categoriaId = null; mudou = true; }
      if (!Array.isArray(s.pausas)) { s.pausas = []; mudou = true; }
      (s.checklist || []).forEach(it => { if (!('situacao' in it)) { it.situacao = null; mudou = true; } });
    });
    DB.usuarios.forEach(u => {
      if (u.perfil === 'funcionario' && !u.profissaoId) { u.profissaoId = 'servicos-gerais'; mudou = true; }
    });
    if (mudou) salvarDB();
  })();

  /* =======================================================================
     CLASSIFICAÇÃO AUTOMÁTICA E DESIGNAÇÃO
     ======================================================================= */
  function pontuar(texto, palavras) {
    const achadas = [];
    (palavras || []).forEach(p => {
      const k = norm(p).trim();
      if (k.length < 3) return;
      if (new RegExp('(^|[^a-z0-9])' + regexEscape(k)).test(texto)) achadas.push(p);
    });
    return achadas;
  }

  function textoDaTarefa(s) {
    return norm([s.nome, s.instrucao, (s.checklist || []).map(i => i.rotulo).join(' ')].join(' '));
  }

  function classificar(s) {
    const texto = textoDaTarefa(s);
    let melhor = null;
    classes().forEach(p => {
      const achadas = pontuar(texto, PALAVRAS_AUTO[p.id]);
      if (achadas.length && (!melhor || achadas.length > melhor.achadas.length)) melhor = { prof: p, achadas };
    });
    return melhor;
  }

  function escolherFuncionario(clienteId, profId) {
    const equipe = funcionariosDoCliente(clienteId).filter(f => f.profissaoId === profId);
    if (!equipe.length) return null;
    return equipe.slice().sort((a, b) => tarefasAbertasDe(a.id) - tarefasAbertasDe(b.id))[0];
  }

  // escolha: 'auto' | 'livre' | 'prof:ID' | 'func:ID'
  function aplicarRegra(s, escolha) {
    s.responsavelId = null;
    s.categoriaId = null;
    if (escolha === 'livre') return { tipo: 'livre' };

    if (escolha.indexOf('func:') === 0) {
      const f = DB.usuarios.find(u => u.id === escolha.slice(5));
      s.responsavelId = f ? f.id : null;
      s.categoriaId = f ? (f.profissaoId || null) : null;
      return { tipo: 'func', func: f };
    }

    let prof = null;
    let auto = false;
    if (escolha.indexOf('prof:') === 0) {
      prof = DB.profissoes.find(p => p.id === escolha.slice(5)) || null;
    } else {
      const c = classificar(s);
      if (c) { prof = c.prof; auto = true; }
    }
    if (!prof) return { tipo: 'livre', semMatch: true };

    s.categoriaId = prof.id;
    const f = escolherFuncionario(s.clienteId, prof.id);
    if (f) { s.responsavelId = f.id; return { tipo: 'func', func: f, prof, auto }; }
    return { tipo: 'aberta', prof, auto };
  }

  function avisoDe(r) {
    const como = r.auto ? ' (reconhecido automaticamente)' : '';
    if (r.tipo === 'func') return 'Tarefa designada a ' + r.func.nome + (r.prof ? ' · ' + r.prof.nome : '') + como + '.';
    if (r.tipo === 'aberta') return 'Ninguém com a classificação "' + r.prof.nome + '" neste cliente: tarefa aberta para esse tipo de funcionário' + como + '.';
    if (r.semMatch) return 'Não foi possível reconhecer o tipo do serviço: tarefa livre para qualquer funcionário.';
    return 'Tarefa cadastrada como livre para qualquer funcionário assumir.';
  }

  /* =======================================================================
     DETALHES PARA SUPERVISOR E CLIENTE (somente leitura)
     ======================================================================= */
  function chipSituacao(it) {
    if (it.situacao === 'manutencao') {
      return '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-300">🔧 Precisa de manutenção</span>';
    }
    if (it.situacao === 'ok') {
      return '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300">✔ Tudo certo</span>';
    }
    return '';
  }

  function detalheSetor(s) {
    if (s.inicioMs == null) return '';
    const pausas = pausasDe(s);
    const agora = Date.now();
    const itens = (s.checklist || []).filter(i => i.situacao);
    const manut = (s.checklist || []).filter(i => i.situacao === 'manutencao');
    const totalP = totalPausasMs(s, s.fimMs || agora);
    const aberta = pausaAberta(s);

    return `
      <div class="mt-2 pt-3 border-t border-[#1f3661] space-y-2.5">
        <div class="text-xs font-bold text-slate-200">⏱ Tempo de serviço:
          <span class="text-emerald-300">${fmtDur(tempoServicoMs(s))}</span>
          ${pausas.length ? `<span class="text-slate-400 font-semibold">· ${pausas.length} pausa(s), total ${fmtDur(totalP)} (não contam no tempo)</span>` : ''}
          ${aberta ? '<span class="text-amber-300 font-extrabold">· EM PAUSA AGORA</span>' : ''}
        </div>

        ${pausas.length ? `
          <div class="space-y-1">
            <div class="text-[11px] font-extrabold uppercase text-slate-300">Histórico de pausas</div>
            ${pausas.map((p, i) => `
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-[#112445]">
                <span class="text-slate-200">${i + 1}ª pausa · ${fmtHora(p.inicioMs)} → ${p.fimMs ? fmtHora(p.fimMs) : 'em andamento'} (${fmtDur((p.fimMs || agora) - p.inicioMs)})</span>
                <span class="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 font-bold">${esc(motivoTexto(p.motivo))}</span>
              </div>`).join('')}
          </div>` : ''}

        ${itens.length ? `
          <div class="space-y-1">
            <div class="text-[11px] font-extrabold uppercase text-slate-300">Situação dos itens</div>
            ${itens.map(it => `
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-[#112445]">
                <span class="text-slate-200">${esc(it.rotulo)}</span>${chipSituacao(it)}
              </div>`).join('')}
          </div>` : ''}

        ${manut.length ? `
          <div class="text-xs font-extrabold text-red-300 px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30">
            🔧 Atenção: ${manut.length} item(ns) precisa(m) de manutenção — ${manut.map(i => esc(i.rotulo)).join(', ')}.
            Confira nas fotos.
          </div>` : ''}
      </div>`;
  }

  // ajusta o texto do selo de status e acrescenta os detalhes em cada cartão já desenhado
  function enriquecerCartoes(cartoes, setores) {
    if (!cartoes || cartoes.length !== setores.length) return;
    setores.forEach((s, i) => {
      const card = cartoes[i];
      if (!card) return;
      const selo = card.querySelector && card.querySelector('span');
      if (selo) {
        selo.textContent = s.fimMs != null
          ? 'Concluído em ' + fmtDur(tempoServicoMs(s))
          : pausaAberta(s)
            ? 'Em pausa'
            : s.inicioMs != null
              ? 'Em andamento (' + fmtDur(tempoServicoMs(s)) + ')'
              : 'Aguardando início';
      }
      const extra = detalheSetor(s);
      if (extra && card.insertAdjacentHTML) card.insertAdjacentHTML('beforeend', extra);
    });
  }

  window.EQUIPE = { detalheSetor, tempoServicoMs, fmtDur, classificar, enriquecerCartoes };

  /* =======================================================================
     EDITAR / REMOVER CADASTROS (somente supervisor)
     ======================================================================= */
  const ehSupervisor = () => !!sessao && sessao.perfil === 'supervisor';

  const emAndamentoDe = u =>
    DB.setores.filter(s => s.responsavelId === u.id && s.inicioMs != null && s.fimMs == null);

  // setores ainda não iniciados que estavam com a pessoa voltam a ser distribuídos
  function liberarSetoresDe(u) {
    DB.setores
      .filter(s => s.responsavelId === u.id && s.inicioMs == null && s.fimMs == null)
      .forEach(s => aplicarRegra(s, s.categoriaId ? 'prof:' + s.categoriaId : 'auto'));
  }

  function salvarEdicao(userId, d) {
    if (!ehSupervisor()) return { ok: false, msg: 'Somente supervisores podem editar cadastros.' };
    const u = DB.usuarios.find(x => x.id === userId);
    if (!u) return { ok: false, msg: 'Cadastro não encontrado.' };

    const nome = String(d.nome || '').trim();
    const usuario = String(d.usuario || '').trim();
    const senha = String(d.senha || '');
    if (!nome || !usuario) return { ok: false, msg: 'Preencha o nome e o usuário.' };
    if (DB.usuarios.some(x => x.id !== u.id && x.usuario.toLowerCase() === usuario.toLowerCase())) {
      return { ok: false, msg: 'Este usuário já existe.' };
    }
    if (senha && senha.length < 6) return { ok: false, msg: 'A nova senha precisa ter pelo menos 6 caracteres.' };

    const ehFunc = u.perfil === 'funcionario';
    let mudouLocalOuClasse = false;
    let resumo = 'Cadastro de ' + nome + ' atualizado.';

    if (ehFunc) {
      const clienteNovo = Number(d.clienteId);
      const classeNova = d.profissao;
      if (!DB.clientes.some(c => c.id === clienteNovo)) return { ok: false, msg: 'Escolha um local (cliente) válido.' };
      if (!classes().some(p => p.id === classeNova)) return { ok: false, msg: 'Escolha uma classificação válida.' };

      mudouLocalOuClasse = clienteNovo !== u.clienteId || classeNova !== u.profissaoId;
      if (mudouLocalOuClasse) {
        const abertos = emAndamentoDe(u);
        if (abertos.length) {
          return { ok: false, msg: 'Há trabalho em andamento (' + abertos.map(s => s.nome).join(', ') +
            '). Finalize antes de mudar o local ou a classificação.' };
        }
      }
      if (clienteNovo !== u.clienteId) resumo = nome + ' agora trabalha em ' + nomeCliente(clienteNovo) + '.';
      u.clienteId = clienteNovo;
      u.profissaoId = classeNova;
      u.cargo = nomeProf(classeNova);
    }

    u.nome = nome;
    u.tel = String(d.tel || '').trim();
    u.usuario = usuario;
    if (senha) u.senha = senha;
    if (mudouLocalOuClasse) liberarSetoresDe(u);
    salvarDB();
    return { ok: true, msg: resumo };
  }

  function removerFuncionario(userId) {
    if (!ehSupervisor()) return { ok: false, msg: 'Somente supervisores podem remover cadastros.' };
    const u = DB.usuarios.find(x => x.id === userId);
    if (!u || u.perfil !== 'funcionario') return { ok: false, msg: 'Cadastro não encontrado.' };
    const abertos = emAndamentoDe(u);
    if (abertos.length) {
      return { ok: false, msg: 'Há trabalho em andamento (' + abertos.map(s => s.nome).join(', ') + '). Finalize antes de remover.' };
    }
    DB.usuarios = DB.usuarios.filter(x => x.id !== u.id);
    liberarSetoresDe(u);
    salvarDB();
    return { ok: true, msg: u.nome + ' removido. Os trabalhos já concluídos continuam no histórico.' };
  }

  Object.assign(window.EQUIPE, { salvarEdicao, removerFuncionario });

  function abrirEdicao(userId) {
    if (!ehSupervisor()) { toast('Somente supervisores podem editar cadastros.', 'err'); return; }
    const u = DB.usuarios.find(x => x.id === userId);
    if (!u) return;
    const ehFunc = u.perfil === 'funcionario';
    const antigo = document.getElementById('modal-edicao');
    if (antigo) antigo.remove();

    const campo = 'w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]';
    const rotulo = 'block text-xs font-bold text-slate-300 mb-1';

    document.body.insertAdjacentHTML('beforeend', `
      <div id="modal-edicao" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
        <form class="w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[#1c3258] bg-[#08162e] p-5 space-y-4 shadow-2xl">
          <h3 class="text-base font-extrabold text-white">${ehFunc ? 'Editar colaborador' : 'Editar supervisor'}</h3>
          <div class="grid sm:grid-cols-2 gap-3">
            <div>
              <label class="${rotulo}">Nome completo*</label>
              <input name="nome" required value="${esc(u.nome)}" class="${campo}">
            </div>
            <div>
              <label class="${rotulo}">Telefone / WhatsApp</label>
              <input name="tel" value="${esc(u.tel || '')}" class="${campo}">
            </div>
            <div>
              <label class="${rotulo}">Usuário de login*</label>
              <input name="usuario" required value="${esc(u.usuario)}" autocapitalize="none" autocorrect="off" spellcheck="false" class="${campo}">
            </div>
            <div>
              <label class="${rotulo}">Nova senha (em branco = manter)</label>
              <input name="senha" type="password" minlength="6" autocomplete="new-password" placeholder="Mínimo 6 caracteres" class="${campo}">
            </div>
          </div>
          ${ehFunc ? `
          <div class="p-3.5 rounded-xl bg-[#0c1d3a] border border-[#1f3661] space-y-3">
            <div class="text-xs font-extrabold uppercase text-white">Designação</div>
            <div>
              <label class="${rotulo}">Local (cliente) onde trabalha</label>
              <select name="clienteId" class="${campo}">
                ${DB.clientes.map(c => `<option value="${c.id}" ${c.id === u.clienteId ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="${rotulo}">Classificação</label>
              <select name="profissao" class="${campo}">
                ${classes().map(p => `<option value="${esc(p.id)}" ${p.id === u.profissaoId ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}
              </select>
            </div>
            <p class="text-[11px] text-slate-400">Para designar este colaborador a outro cliente, escolha o novo local. Os setores dele que ainda não foram iniciados são redistribuídos para os outros colaboradores do cliente antigo. Trabalho em andamento precisa ser finalizado antes.</p>
          </div>` : ''}
          <div class="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" data-fechar class="px-4 py-2.5 rounded-xl bg-[#14284d] hover:bg-[#1b3566] border border-[#294578] text-xs font-bold text-slate-200 cursor-pointer">Cancelar</button>
            <button type="submit" class="px-5 py-2.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-extrabold cursor-pointer">Salvar alterações</button>
          </div>
        </form>
      </div>`);

    const modal = document.getElementById('modal-edicao');
    const fechar = () => modal.remove();
    modal.addEventListener('click', ev => { if (ev.target === modal) fechar(); });
    modal.querySelector('[data-fechar]').onclick = fechar;
    modal.querySelector('form').onsubmit = ev => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const r = salvarEdicao(u.id, {
        nome: fd.get('nome'), tel: fd.get('tel'), usuario: fd.get('usuario'), senha: fd.get('senha'),
        profissao: fd.get('profissao'), clienteId: fd.get('clienteId')
      });
      toast(r.msg, r.ok ? 'ok' : 'err');
      if (r.ok) { fechar(); supAbaFuncionarios(); }
    };
  }

  // um único "ouvinte" de cliques cuida de todos os botões Editar / Remover da tela
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', ev => {
      const alvo = ev.target && ev.target.closest ? ev.target : null;
      if (!alvo) return;
      const editar = alvo.closest('[data-edit-user]');
      if (editar) { abrirEdicao(editar.dataset.editUser); return; }
      const apagar = alvo.closest('[data-del-user]');
      if (apagar) {
        const u = DB.usuarios.find(x => x.id === apagar.dataset.delUser);
        if (!u || !confirm('Remover ' + u.nome + '? Os trabalhos já concluídos continuam no histórico.')) return;
        const r = removerFuncionario(u.id);
        toast(r.msg, r.ok ? 'ok' : 'err');
        if (r.ok) supAbaFuncionarios();
      }
    });
  }

  /* =======================================================================
     SUPERVISOR · ABA FUNCIONÁRIOS
     ======================================================================= */
  const supAbaFuncionariosOriginal = supAbaFuncionarios;
  supAbaFuncionarios = function () {
    supAbaFuncionariosOriginal();

    const opcoes = marcado => classes()
      .map(p => `<option value="${esc(p.id)}" ${marcado === p.id ? 'selected' : ''}>${esc(p.nome)}</option>`)
      .join('');

    // 1) barra "Cargo / classificação": Supervisor ou Colaborador (e a classificação dele)
    const form = $('#form-cad-fn');
    const botao = form && form.querySelector('button[type="submit"]');
    if (form && botao) {
      botao.insertAdjacentHTML('beforebegin', `
        <div data-bloco="cargo">
          <label class="block text-xs font-bold text-slate-300 mb-1">Cargo / classificação*</label>
          <select name="profissao" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none">
            <option value="supervisor">Supervisor Geral</option>
            <optgroup label="Colaborador">
              ${opcoes('servicos-gerais')}
            </optgroup>
          </select>
          <p class="text-[11px] text-slate-400 mt-1">Somente supervisores podem fazer este cadastro. O supervisor tem a visão geral do sistema e não fica vinculado a um cliente. O colaborador executa os setores da sua classificação.</p>
        </div>`);

      // ao escolher Supervisor, o campo "Cliente vinculado" some
      const titulo = form.querySelector('h2');
      const campoCli = form.querySelector('[name="clienteId"]');
      const blocoCli = campoCli && campoCli.parentElement;
      const seletor = form.querySelector('[name="profissao"]');
      const ajustar = () => {
        const sup = !!(seletor && seletor.value === 'supervisor');
        if (blocoCli && blocoCli.classList) blocoCli.classList.toggle('hidden', sup);
        if (titulo) titulo.textContent = sup ? 'Cadastrar Supervisor Geral' : 'Cadastrar Colaborador';
        botao.textContent = sup ? 'Salvar Supervisor' : 'Salvar Colaborador';
      };
      if (seletor) { seletor.onchange = ajustar; ajustar(); }

      const original = form.onsubmit;
      form.onsubmit = e => {
        e.preventDefault();

        // trava: só supervisor cadastra funcionários e supervisores
        if (!sessao || sessao.perfil !== 'supervisor') {
          toast('Somente supervisores podem fazer cadastros.', 'err');
          return;
        }

        const fd = new FormData(form);
        const profId = fd.get('profissao');

        if (profId === 'supervisor') {
          const usuario = String(fd.get('usuario') || '').trim();
          if (DB.usuarios.some(u => u.usuario.toLowerCase() === usuario.toLowerCase())) {
            toast('Este usuário já existe.', 'err');
            return;
          }
          DB.usuarios.push({
            id: 'u-sup-' + Date.now(),
            nome: String(fd.get('nome') || '').trim(),
            tel: String(fd.get('tel') || '').trim(),
            usuario,
            senha: fd.get('senha'),
            perfil: 'supervisor',
            cargo: 'Supervisor Geral',
            profissaoId: 'supervisor',
            clienteId: null,
            cpf: ''
          });
          salvarDB();
          toast('Supervisor cadastrado!');
          supAbaFuncionarios();
          return;
        }

        const antes = DB.usuarios.length;
        original(e);
        if (DB.usuarios.length > antes) {
          const novo = DB.usuarios[DB.usuarios.length - 1];
          novo.profissaoId = profId;
          novo.cargo = nomeProf(profId);
          salvarDB();
          supAbaFuncionarios();
        }
      };
    }

    // 1b) botões Editar / Remover em cada colaborador da lista "Funcionários Cadastrados"
    const listaFuncs = form && form.nextElementSibling;
    const cartoesFuncs = listaFuncs && listaFuncs.children ? Array.from(listaFuncs.children).slice(1) : [];
    const colaboradores = DB.usuarios.filter(u => u.perfil === 'funcionario');
    if (cartoesFuncs.length === colaboradores.length) {
      colaboradores.forEach((c, i) => {
        if (!cartoesFuncs[i].insertAdjacentHTML) return;
        cartoesFuncs[i].insertAdjacentHTML('beforeend', `
          <div class="flex gap-2">
            <button data-edit-user="${esc(c.id)}" class="px-3.5 py-2 rounded-xl bg-[#14284d] hover:bg-[#1b3566] border border-[#294578] text-xs font-bold text-slate-200 cursor-pointer">Editar</button>
            <button data-del-user="${esc(c.id)}" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-xs font-bold cursor-pointer">Remover</button>
          </div>`);
      });
    }

    // 2) painel: classificação de cada funcionário já cadastrado
    const funcs = DB.usuarios.filter(u => u.perfil === 'funcionario');
    $('#area-sup').insertAdjacentHTML('beforeend', `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-5 space-y-3">
        <h3 class="text-sm font-extrabold text-white">Classificação de cada funcionário</h3>
        ${funcs.length ? funcs.map(f => `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661]">
            <div class="text-sm font-bold text-white">${esc(f.nome)} <span class="text-xs font-semibold text-orange-400">· ${esc(nomeCliente(f.clienteId))}</span></div>
            <select data-prof-func="${esc(f.id)}" class="px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-xs font-bold text-white outline-none">
              ${opcoes(f.profissaoId)}
            </select>
          </div>`).join('') : '<p class="text-xs text-slate-400">Nenhum funcionário cadastrado.</p>'}
      </div>`);

    document.querySelectorAll('[data-prof-func]').forEach(sel => {
      sel.onchange = () => {
        const f = DB.usuarios.find(u => u.id === sel.dataset.profFunc);
        if (!f) return;
        f.profissaoId = sel.value;
        f.cargo = nomeProf(sel.value);
        salvarDB();
        toast(f.nome + ' agora é ' + nomeProf(sel.value) + '.');
      };
    });

    // 3) painel: classificações existentes (criar novas / remover as criadas)
    $('#area-sup').insertAdjacentHTML('beforeend', `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-5 space-y-3">
        <h3 class="text-sm font-extrabold text-white">Classificações de funcionários</h3>
        <div class="flex flex-wrap gap-2">
          ${classes().map(p => `
            <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#14284d] border border-[#294578] text-xs font-bold text-slate-200">
              ${esc(p.nome)}
              ${p.fixa ? '' : `<button data-rem-prof="${esc(p.id)}" class="text-red-300 hover:text-red-200 cursor-pointer" title="Remover">✕</button>`}
            </span>`).join('')}
        </div>
        <form id="form-nova-prof" class="flex flex-wrap gap-2 pt-3 border-t border-[#1c3258]">
          <input name="nome" required placeholder="Nova classificação (ex.: Jardineiro)" class="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
          <button type="submit" class="px-5 py-2 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-extrabold cursor-pointer">Adicionar</button>
        </form>
      </div>`);

    document.querySelectorAll('[data-rem-prof]').forEach(btn => {
      btn.onclick = () => {
        const p = DB.profissoes.find(x => x.id === btn.dataset.remProf);
        if (!p || p.fixa) return;
        if (DB.usuarios.some(u => u.profissaoId === p.id) || DB.setores.some(s => s.categoriaId === p.id)) {
          toast('Há funcionários ou setores usando essa classificação.', 'err');
          return;
        }
        DB.profissoes = DB.profissoes.filter(x => x.id !== p.id);
        salvarDB();
        toast('Classificação removida.');
        supAbaFuncionarios();
      };
    });

    $('#form-nova-prof').onsubmit = e => {
      e.preventDefault();
      const nome = String(new FormData(e.target).get('nome') || '').trim();
      if (!nome) return;
      if (DB.profissoes.some(p => norm(p.nome) === norm(nome))) {
        toast('Essa classificação já existe.', 'err');
        return;
      }
      let id = norm(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'classe';
      while (DB.profissoes.some(p => p.id === id)) id += '-' + (Date.now() % 1000);
      DB.profissoes.push({ id, nome, fixa: false });
      salvarDB();
      toast('Classificação "' + nome + '" criada!');
      supAbaFuncionarios();
    };
  };

  /* ---------- Supervisores Gerais (cadastrar, listar, remover) ---------- */
  const supAbaFuncionariosComClasses = supAbaFuncionarios;
  supAbaFuncionarios = function () {
    supAbaFuncionariosComClasses();

    const sups = DB.usuarios.filter(u => u.perfil === 'supervisor');
    $('#area-sup').insertAdjacentHTML('beforeend', `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-5 space-y-4">
        <h3 class="text-sm font-extrabold text-white">Supervisores Gerais (${sups.length})</h3>
        <div class="space-y-2">
          ${sups.map(s => `
            <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661]">
              <div>
                <div class="text-sm font-bold text-white">${esc(s.nome)} ${s.id === sessao.id ? '<span class="text-xs text-orange-400">(você)</span>' : ''}</div>
                <div class="text-xs text-slate-400">Usuário: <span class="text-slate-200">${esc(s.usuario)}</span> · Tel: ${esc(s.tel || '-')}</div>
              </div>
              <div class="flex gap-2"><button data-edit-user="${esc(s.id)}" class="px-3 py-1.5 rounded-xl bg-[#14284d] hover:bg-[#1b3566] border border-[#294578] text-slate-200 text-xs font-bold cursor-pointer">Editar</button>${s.id !== sessao.id && sups.length > 1 ? `<button data-rem-sup="${esc(s.id)}" class="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-xs font-bold cursor-pointer">Remover</button>` : ''}</div>
            </div>`).join('')}
        </div>
        <p class="text-[11px] text-slate-400 pt-3 border-t border-[#1c3258]">Para cadastrar um novo supervisor, use o formulário acima e escolha <b>Supervisor Geral</b> em "Cargo / classificação".</p>
      </div>`);

    document.querySelectorAll('[data-rem-sup]').forEach(btn => {
      btn.onclick = () => {
        const alvo = DB.usuarios.find(u => u.id === btn.dataset.remSup);
        if (!sessao || sessao.perfil !== 'supervisor') return;
        if (!alvo || !confirm('Remover o supervisor ' + alvo.nome + '?')) return;
        if (DB.usuarios.filter(u => u.perfil === 'supervisor').length <= 1) return;
        DB.usuarios = DB.usuarios.filter(u => u.id !== alvo.id);
        salvarDB();
        toast('Supervisor removido.');
        supAbaFuncionarios();
      };
    });
  };

  /* =======================================================================
     SUPERVISOR · ABA CLIENTES E SETORES
     ======================================================================= */
  const supAbaClientesOriginal = supAbaClientes;
  supAbaClientes = function () {
    supAbaClientesOriginal();

    const cli = DB.clientes.find(c => c.id === clienteSelecionadoId);
    if (!cli) return;
    const equipe = funcionariosDoCliente(cli.id);
    const setores = DB.setores.filter(s => s.clienteId === cli.id);

    // 1) barra de classificação no cadastro do setor
    const form = $('#form-cad-setor');
    const botao = form && form.querySelector('button[type="submit"]');
    if (form && botao) {
      botao.insertAdjacentHTML('beforebegin', `
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">Classificação do serviço (quem executa)</label>
          <select name="regra" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none">
            <option value="auto">Automático (o sistema reconhece pelo nome e checklist)</option>
            <optgroup label="Escolher a classificação">
              ${classes().map(p => `<option value="prof:${esc(p.id)}">${esc(p.nome)}</option>`).join('')}
            </optgroup>
            ${equipe.length ? `<optgroup label="Funcionário específico">
              ${equipe.map(f => `<option value="func:${esc(f.id)}">${esc(f.nome)} · ${esc(nomeProf(f.profissaoId))}</option>`).join('')}
            </optgroup>` : ''}
            <option value="livre">Livre (qualquer funcionário assume)</option>
          </select>
        </div>`);

      const original = form.onsubmit;
      form.onsubmit = e => {
        e.preventDefault();
        const escolha = new FormData(form).get('regra') || 'auto';
        const antes = DB.setores.length;
        original(e);
        if (DB.setores.length > antes) {
          const nova = DB.setores[DB.setores.length - 1];
          nova.pausas = [];
          (nova.checklist || []).forEach(it => { it.situacao = null; });
          const r = aplicarRegra(nova, escolha);
          salvarDB();
          toast(avisoDe(r));
          supAbaClientes();
        }
      };
    }

    // 2) cartões dos setores: tempo de serviço, pausas e situação dos itens
    const lista = form && form.nextElementSibling;
    enriquecerCartoes(lista ? Array.from(lista.children) : [], setores);

    // 3) painel: quem executa cada setor
    $('#area-sup').insertAdjacentHTML('beforeend', `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-extrabold text-white">Quem executa cada setor · ${esc(cli.nome)}</h3>
          <button id="btn-redesignar" class="px-3.5 py-2 rounded-xl bg-[#14284d] hover:bg-[#1b3566] border border-[#294578] text-xs font-bold text-slate-200 cursor-pointer">
            Classificar automaticamente os setores livres
          </button>
        </div>
        ${setores.length ? setores.map(s => {
          const iniciado = s.inicioMs != null;
          const concluido = s.fimMs != null;
          return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661]">
            <div class="text-sm font-bold text-white">${esc(s.nome)}
              ${s.categoriaId ? `<span class="text-[11px] font-semibold text-violet-300">· ${esc(nomeProf(s.categoriaId))}</span>` : ''}
              <span class="text-xs font-semibold ${concluido ? 'text-emerald-300' : iniciado ? 'text-amber-300' : 'text-sky-300'}">
                · ${concluido ? 'concluído' : pausaAberta(s) ? 'em pausa' : iniciado ? 'em andamento' : 'aguardando'}
              </span>
            </div>
            <select data-resp-setor="${s.id}" ${iniciado ? 'disabled' : ''}
              class="px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-xs font-bold text-white outline-none ${iniciado ? 'opacity-60' : ''}">
              <option value="">Livre (${s.categoriaId ? 'aberto para ' + esc(nomeProf(s.categoriaId)) : 'qualquer um assume'})</option>
              ${equipe.map(f => `<option value="${esc(f.id)}" ${s.responsavelId === f.id ? 'selected' : ''}>${esc(f.nome)} · ${esc(nomeProf(f.profissaoId))}</option>`).join('')}
            </select>
          </div>`;
        }).join('') : '<p class="text-xs text-slate-400">Nenhum setor cadastrado para este cliente.</p>'}
        <p class="text-[11px] text-slate-400">O responsável só pode ser trocado antes de o trabalho ser iniciado.</p>
      </div>`);

    document.querySelectorAll('[data-resp-setor]').forEach(sel => {
      sel.onchange = () => {
        const s = DB.setores.find(x => x.id === Number(sel.dataset.respSetor));
        if (!s || s.inicioMs != null) return;
        s.responsavelId = sel.value || null;
        if (s.responsavelId) {
          const f = DB.usuarios.find(u => u.id === s.responsavelId);
          if (f && f.profissaoId) s.categoriaId = f.profissaoId;
        }
        salvarDB();
        toast(s.responsavelId ? 'Setor designado a ' + nomeUsuario(s.responsavelId) + '.' : 'Setor liberado.');
        supAbaClientes();
      };
    });

    $('#btn-redesignar').onclick = () => {
      let n = 0;
      setores.filter(s => !s.responsavelId && s.inicioMs == null).forEach(s => {
        const r = aplicarRegra(s, 'auto');
        if (r.tipo === 'func' || r.tipo === 'aberta') n++;
      });
      salvarDB();
      toast(n ? n + ' setor(es) classificado(s) automaticamente.' : 'Nenhum setor livre pôde ser reconhecido.');
      supAbaClientes();
    };
  };

  /* =======================================================================
     CLIENTE: mesma tela de antes + tempo de serviço, pausas e situação dos itens
     ======================================================================= */
  const renderClienteOriginal = renderCliente;
  renderCliente = function () {
    renderClienteOriginal();
    const area = $('#conteudo');
    const lista = area && area.children && area.children[1];
    const setores = DB.setores.filter(s => s.clienteId === sessao.clienteId);
    enriquecerCartoes(lista && lista.children ? Array.from(lista.children) : [], setores);
  };

  /* =======================================================================
     FUNCIONÁRIO: vê as tarefas do local, mas só age nas da sua área
     ======================================================================= */
  renderFuncionario = function () {
    limparTimer();
    const todas = DB.setores.filter(s => s.clienteId === sessao.clienteId);
    const cli = DB.clientes.find(c => c.id === sessao.clienteId);

    const abertaParaMim = s => !s.responsavelId && (!s.categoriaId || s.categoriaId === sessao.profissaoId);
    const minhas = todas.filter(s => s.responsavelId === sessao.id);
    const livres = todas.filter(abertaParaMim);
    const outras = todas.filter(s => s.responsavelId !== sessao.id && !abertaParaMim(s));

    const cartao = s => {
      const meu = s.responsavelId === sessao.id;
      const livre = abertaParaMim(s);
      const iniciado = s.inicioMs != null;
      const concluido = s.fimMs != null;
      const aberta = pausaAberta(s);
      const emExecucao = iniciado && !concluido && !aberta;
      const agir = (meu || livre) && !concluido;

      let controles;
      if (concluido) {
        controles = `<button disabled class="w-full py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 font-extrabold text-sm cursor-not-allowed">Trabalho finalizado</button>`;
      } else if (!meu && !livre) {
        const motivo = s.responsavelId
          ? 'Designado a ' + esc(nomeUsuario(s.responsavelId))
          : 'Aberto para ' + esc(nomeProf(s.categoriaId));
        controles = `<div class="w-full py-3 rounded-xl bg-slate-800/60 border border-slate-700 text-slate-300 font-bold text-xs text-center">${motivo} · somente visualização</div>`;
      } else if (!iniciado) {
        controles = `<button onclick="iniciarSetor(${s.id})" class="w-full py-3.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-extrabold text-sm cursor-pointer">${livre && !meu ? 'Assumir e iniciar trabalho' : 'Iniciar trabalho'}</button>`;
      } else if (aberta) {
        controles = `
          <div class="rounded-xl bg-amber-400/10 border border-amber-400/40 p-3.5 space-y-2.5">
            <div class="text-sm font-extrabold text-amber-300">⏸ Em pausa desde ${fmtHora(aberta.inicioMs)}
              (<span id="pausa-${s.id}">${fmtDur(Date.now() - aberta.inicioMs)}</span>)</div>
            <select onchange="definirMotivoPausa(${s.id}, this.value)"
              class="w-full px-3 py-2.5 rounded-xl bg-[#112445] border border-[#253f6e] text-sm font-bold text-white outline-none">
              <option value="">Escolha o motivo da pausa...</option>
              ${MOTIVOS_PAUSA.map(m => `<option value="${m.v}" ${aberta.motivo === m.v ? 'selected' : ''}>${m.t}</option>`).join('')}
            </select>
            <button onclick="retomarSetor(${s.id})" class="w-full py-3.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-extrabold text-sm cursor-pointer">▶ Retornar ao trabalho</button>
          </div>`;
      } else {
        controles = `
          <div class="grid grid-cols-2 gap-2.5">
            <button onclick="pausarSetor(${s.id})" class="py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-extrabold text-sm cursor-pointer">⏸ Pausar</button>
            <button onclick="finalizarSetor(${s.id})" class="py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm cursor-pointer">Finalizar trabalho</button>
          </div>`;
      }

      const selo = meu
        ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#f97316]/20 text-orange-300">Seu setor</span>'
        : livre
          ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-500/20 text-violet-300">Livre</span>'
          : `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-500/20 text-slate-300">${esc(s.responsavelId ? nomeUsuario(s.responsavelId) : nomeProf(s.categoriaId))}</span>`;

      const status = concluido ? 'Concluído' : aberta ? 'Em pausa' : iniciado ? 'Em andamento' : 'Pendente';
      const statusCor = concluido ? 'bg-emerald-500/20 text-emerald-300'
        : aberta ? 'bg-amber-400/20 text-amber-300'
          : iniciado ? 'bg-amber-400/20 text-amber-300' : 'bg-sky-500/20 text-sky-300';

      const itens = (s.checklist || []).map(it => {
        const podeMarcar = emExecucao && agir;
        const mostrarBarra = it.feito && podeMarcar;
        return `
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="alternarItem(${s.id}, ${it.id})" ${podeMarcar ? '' : 'disabled'}
              class="flex-1 min-w-[170px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between transition ${it.feito ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200' : 'bg-[#112445] border-[#253f6e] text-slate-200'} ${podeMarcar ? 'cursor-pointer hover:border-[#f97316]' : 'opacity-75 cursor-not-allowed'}">
              <span>${esc(it.rotulo)}</span>
              <span class="text-xs font-extrabold">${it.feito ? '✔ FEITO' : 'PENDENTE'}</span>
            </button>
            ${mostrarBarra ? `
              <select onchange="definirSituacaoItem(${s.id}, ${it.id}, this.value)"
                class="px-3 py-2.5 rounded-xl bg-[#112445] border ${it.situacao ? 'border-[#253f6e]' : 'border-amber-400'} text-xs font-bold text-white outline-none">
                <option value="">Situação do item...</option>
                ${SITUACOES.map(o => `<option value="${o.v}" ${it.situacao === o.v ? 'selected' : ''}>${o.t}</option>`).join('')}
              </select>` : (it.situacao ? chipSituacao(it) : '')}
          </div>`;
      }).join('');

      return `
        <div class="bg-[#08162e] border ${meu ? 'border-[#f97316]/50' : 'border-[#1c3258]'} rounded-2xl p-5 space-y-4 ${!meu && !livre ? 'opacity-80' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-lg font-extrabold text-white">${esc(s.nome)}</h2>
              ${s.categoriaId ? `<div class="text-[11px] font-bold text-violet-300">Área: ${esc(nomeProf(s.categoriaId))}</div>` : ''}
              ${s.instrucao ? `<p class="text-xs text-slate-400">${esc(s.instrucao)}</p>` : ''}
            </div>
            <div class="flex items-center gap-2">
              ${selo}
              <span class="px-3 py-1 rounded-full text-xs font-bold ${statusCor}">${status}</span>
            </div>
          </div>

          ${controles}

          <div class="p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661] text-xs font-bold">
            ${concluido
              ? `<span class="text-emerald-300">Tempo de serviço: ${fmtDur(tempoServicoMs(s))} (sem contar as pausas)</span>`
              : iniciado
                ? `<span class="text-amber-300">Tempo de serviço: <span id="crono-${s.id}">${fmtDur(tempoServicoMs(s))}</span>${aberta ? ' (parado na pausa)' : ''}</span>`
                : `<span class="text-slate-400">Tempo: 00:00 (aguardando início)</span>`}
          </div>

          <div class="space-y-2">
            <div class="text-xs font-extrabold uppercase text-slate-300">Checklist do Setor</div>
            ${itens}
            ${emExecucao && agir ? '<p class="text-[11px] text-slate-400">Ao marcar um item como feito, escolha se está tudo certo ou se precisa de manutenção.</p>' : ''}
          </div>

          ${concluido ? detalheSetor(s) : (pausasDe(s).length ? detalheSetor(s) : '')}

          ${concluido ? `
            <div class="pt-3 border-t border-[#1c3258] space-y-3">
              ${meu ? `<button type="button" onclick="solicitarCamera(${s.id})" class="px-5 py-3 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-2"><span>📷 Tirar Foto da Parte Limpa</span></button>` : ''}
              ${s.fotos.length
                ? `<div class="flex flex-wrap gap-2">${s.fotos.map(img => `<img src="${img}" alt="Foto da parte limpa" class="w-20 h-20 object-cover rounded-xl border border-[#2a477a]">`).join('')}</div>`
                : `<p class="text-xs text-slate-400">Nenhuma foto anexada ainda após a conclusão.</p>`}
            </div>` : ''}
        </div>`;
    };

    const secao = (titulo, lista, dica) => lista.length ? `
      <div class="space-y-3">
        <div class="flex items-baseline gap-2">
          <h3 class="text-sm font-extrabold uppercase text-white">${titulo} (${lista.length})</h3>
          <span class="text-[11px] text-slate-400">${dica}</span>
        </div>
        ${lista.map(cartao).join('')}
      </div>` : '';

    $('#conteudo').innerHTML = `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-[11px] font-bold uppercase text-[#f97316]">Local Designado</div>
          <div class="text-base font-extrabold text-white">${cli ? esc(cli.nome) : 'Sem local'}</div>
          <div class="text-[11px] font-semibold text-violet-300">Sua classificação: ${esc(nomeProf(sessao.profissaoId))}</div>
        </div>
        <div class="text-xs text-slate-400">Você vê todos os setores do local, mas só executa os da sua área.</div>
      </div>

      <div class="space-y-6">
        ${secao('Meus setores', minhas, 'designados a você')}
        ${secao('Setores livres', livres, 'da sua área · quem clicar primeiro assume')}
        ${secao('Setores dos colegas', outras, 'somente visualização')}
        ${todas.length ? '' : '<div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-6 text-center text-sm text-slate-400">Nenhum setor designado para este local.</div>'}
      </div>`;

    const andando = todas.filter(s => s.inicioMs != null && s.fimMs == null);
    if (andando.length) {
      timerHandle = setInterval(() => {
        andando.forEach(s => {
          const c = $('#crono-' + s.id);
          if (c) c.textContent = fmtDur(tempoServicoMs(s));
          const p = $('#pausa-' + s.id);
          const aberta = pausaAberta(s);
          if (p && aberta) p.textContent = fmtDur(Date.now() - aberta.inicioMs);
        });
      }, 1000);
    }
  };

  /* ---------- ações do funcionário ---------- */
  function podeAgir(s) {
    if (s.responsavelId) {
      if (s.responsavelId !== sessao.id) {
        toast('Este setor está designado a ' + nomeUsuario(s.responsavelId) + '.', 'err');
        return false;
      }
      return true;
    }
    if (s.categoriaId && s.categoriaId !== sessao.profissaoId) {
      toast('Este setor é da área de ' + nomeProf(s.categoriaId) + '.', 'err');
      return false;
    }
    return true;
  }
  const achar = id => DB.setores.find(x => x.id === id);

  iniciarSetor = function (setorId) {
    const s = achar(setorId);
    if (!s || s.inicioMs != null || !podeAgir(s)) return;
    if (!s.responsavelId) s.responsavelId = sessao.id;   // setor livre: quem assume vira o responsável
    s.inicioMs = Date.now();
    s.pausas = [];
    salvarDB();
    toast('Trabalho iniciado!');
    renderFuncionario();
  };

  window.pausarSetor = function (setorId) {
    const s = achar(setorId);
    if (!s || s.inicioMs == null || s.fimMs != null || !podeAgir(s)) return;
    if (pausaAberta(s)) return;
    if (!Array.isArray(s.pausas)) s.pausas = [];
    s.pausas.push({ id: Date.now(), inicioMs: Date.now(), fimMs: null, motivo: '' });
    salvarDB();
    toast('Trabalho pausado. Escolha o motivo da pausa.');
    renderFuncionario();
  };

  window.definirMotivoPausa = function (setorId, valor) {
    const s = achar(setorId);
    if (!s || !podeAgir(s)) return;
    const p = pausaAberta(s);
    if (!p) return;
    p.motivo = valor;
    salvarDB();
  };

  window.retomarSetor = function (setorId) {
    const s = achar(setorId);
    if (!s || s.fimMs != null || !podeAgir(s)) return;
    const p = pausaAberta(s);
    if (!p) return;
    if (!p.motivo) {
      toast('Escolha o motivo da pausa antes de retornar.', 'err');
      return;
    }
    p.fimMs = Date.now();
    salvarDB();
    toast('Trabalho retomado!');
    renderFuncionario();
  };

  alternarItem = function (setorId, itemId) {
    const s = achar(setorId);
    if (!s || s.inicioMs == null || s.fimMs != null || pausaAberta(s) || !podeAgir(s)) return;
    const it = s.checklist.find(i => i.id === itemId);
    if (!it) return;
    it.feito = !it.feito;
    if (!it.feito) it.situacao = null;
    salvarDB();
    renderFuncionario();
  };

  window.definirSituacaoItem = function (setorId, itemId, valor) {
    const s = achar(setorId);
    if (!s || s.inicioMs == null || s.fimMs != null || pausaAberta(s) || !podeAgir(s)) return;
    const it = s.checklist.find(i => i.id === itemId);
    if (!it || !it.feito) return;
    it.situacao = valor || null;
    salvarDB();
    renderFuncionario();
  };

  finalizarSetor = function (setorId) {
    const s = achar(setorId);
    if (!s || s.inicioMs == null || s.fimMs != null || !podeAgir(s)) return;
    if (pausaAberta(s)) {
      toast('Retorne da pausa antes de finalizar o trabalho.', 'err');
      return;
    }
    const faltando = (s.checklist || []).filter(i => i.feito && !i.situacao);
    if (faltando.length) {
      toast('Escolha a situação (tudo certo ou manutenção) de: ' + faltando.map(i => i.rotulo).join(', ') + '.', 'err');
      return;
    }
    s.fimMs = Date.now();
    s.concluidoPor = sessao.nome;
    salvarDB();
    const manut = (s.checklist || []).filter(i => i.situacao === 'manutencao').length;
    toast('Serviço executado em ' + fmtDur(tempoServicoMs(s)) + ' (sem pausas)!' +
      (manut ? ' Tire a foto mostrando o que precisa de manutenção.' : ''));
    renderFuncionario();
    solicitarCamera(setorId);
  };
  /* =======================================================================
     PRIMEIRO ACESSO: quando não existe nenhum usuário, cria o primeiro supervisor
     (assim a senha nunca fica escrita dentro do index.html)
     ======================================================================= */
  const telaLoginOriginal = telaLogin;
  telaLogin = function () {
    if (DB.usuarios.length > 0) { telaLoginOriginal(); return; }
    limparTimer();
    $('#app').innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4">
        <div class="w-full max-w-[440px] rounded-2xl border border-[#192c4d] bg-[#07152b]/95 backdrop-blur px-7 sm:px-9 py-9 shadow-2xl">
          <div class="text-center mb-6">
            <img src="logo-y.png" alt="Ynnovar" class="h-14 w-auto mx-auto mb-3">
            <h1 class="text-lg font-extrabold text-white">Primeiro acesso</h1>
            <p class="text-xs text-slate-400 mt-1">Crie o Supervisor Geral. Depois, é ele quem cadastra clientes, colaboradores e outros supervisores.</p>
          </div>
          <form id="form-primeiro" class="space-y-3.5">
            <div>
              <label class="block text-xs font-bold text-white mb-1.5">Nome completo<span class="text-[#f97316]">*</span></label>
              <input name="nome" required autocomplete="name" class="w-full px-3.5 py-2.5 rounded-lg bg-[#112445] border border-[#1f355c] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-white mb-1.5">Telefone / WhatsApp</label>
              <input name="tel" autocomplete="tel" class="w-full px-3.5 py-2.5 rounded-lg bg-[#112445] border border-[#1f355c] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-white mb-1.5">Usuário de login<span class="text-[#f97316]">*</span></label>
              <input name="usuario" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" class="w-full px-3.5 py-2.5 rounded-lg bg-[#112445] border border-[#1f355c] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-white mb-1.5">Senha (mínimo 6 caracteres)<span class="text-[#f97316]">*</span></label>
              <input name="senha" type="password" required minlength="6" autocomplete="new-password" class="w-full px-3.5 py-2.5 rounded-lg bg-[#112445] border border-[#1f355c] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-white mb-1.5">Repita a senha<span class="text-[#f97316]">*</span></label>
              <input name="senha2" type="password" required minlength="6" autocomplete="new-password" class="w-full px-3.5 py-2.5 rounded-lg bg-[#112445] border border-[#1f355c] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <button type="submit" class="w-full py-2.5 mt-1 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm transition cursor-pointer">Criar Supervisor Geral</button>
          </form>
        </div>
      </div>`;

    $('#form-primeiro').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nome = String(fd.get('nome') || '').trim();
      const usuario = String(fd.get('usuario') || '').trim();
      const senha = String(fd.get('senha') || '');
      if (!nome || !usuario) { toast('Preencha o nome e o usuário.', 'err'); return; }
      if (senha.length < 6) { toast('A senha precisa ter pelo menos 6 caracteres.', 'err'); return; }
      if (senha !== fd.get('senha2')) { toast('As senhas não são iguais.', 'err'); return; }
      if (DB.usuarios.length > 0) { telaLogin(); return; }   // alguém já criou
      DB.usuarios.push({
        id: 'u-sup-' + Date.now(),
        usuario,
        senha,
        perfil: 'supervisor',
        nome,
        cargo: 'Supervisor Geral',
        profissaoId: 'supervisor',
        clienteId: null,
        cpf: '',
        tel: String(fd.get('tel') || '').trim()
      });
      salvarDB();
      toast('Supervisor criado! Entre com o usuário e a senha que você acabou de definir.');
      telaLogin();
    };
  };

  // o script principal já desenhou o login antes deste arquivo carregar: redesenha se for o primeiro acesso
  if (DB.usuarios.length === 0 && !sessao) render();
})();
