/* =========================================================================
   TAREFAS.JS — Designação automática de tarefas por palavra-chave
   -------------------------------------------------------------------------
   Como funciona:
   1) Cada funcionário tem "palavras-chave" (ex.: banheiro, vidros, jardim).
   2) Ao cadastrar um setor/tarefa, o sistema procura essas palavras no nome,
      na instrução e no checklist da tarefa e designa ao funcionário que mais
      combina (empate: quem tem menos tarefas abertas).
   3) TODOS os funcionários do cliente veem TODAS as tarefas do cliente, mas só
      o responsável consegue iniciar, marcar o checklist, finalizar e fotografar.
   4) Se nenhuma palavra combinar, a tarefa fica LIVRE: o primeiro funcionário
      que clicar em "Assumir e iniciar" passa a ser o responsável.
   5) O supervisor pode trocar o responsável a qualquer momento (enquanto a
      tarefa não tiver sido iniciada).

   Instalação: salvar este arquivo na pasta do projeto e colocar a linha
   <script src="tarefas.js"></script> logo DEPOIS do </script> final do index.html
   ========================================================================= */
(function () {
  if (typeof DB === 'undefined' || typeof salvarDB !== 'function') {
    console.error('tarefas.js: carregue este arquivo DEPOIS do script principal do index.html.');
    return;
  }

  /* ---------- utilitários ---------- */
  const norm = t => String(t == null ? '' : t)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const lerPalavras = texto => String(texto || '')
    .split(/[,;\n]/).map(p => p.trim()).filter(p => p.length >= 2);

  const nomeUsuario = id => {
    const u = DB.usuarios.find(x => x.id === id);
    return u ? u.nome : 'Colega';
  };

  const funcionariosDoCliente = clienteId =>
    DB.usuarios.filter(u => u.perfil === 'funcionario' && u.clienteId === clienteId);

  const tarefasAbertasDe = funcId =>
    DB.setores.filter(s => s.responsavelId === funcId && s.fimMs == null).length;

  /* ---------- o "cérebro": escolhe o funcionário pela palavra-chave ---------- */
  function designarAutomatico(setor) {
    const textoTarefa = norm([
      setor.nome,
      setor.instrucao,
      (setor.checklist || []).map(i => i.rotulo).join(' ')
    ].join(' '));

    let melhor = null;
    funcionariosDoCliente(setor.clienteId).forEach(f => {
      const achadas = (f.palavrasChave || [])
        .filter(p => norm(p).length >= 2 && textoTarefa.includes(norm(p)));
      if (!achadas.length) return;
      const candidato = { func: f, pontos: achadas.length, abertas: tarefasAbertasDe(f.id), achadas };
      if (!melhor
        || candidato.pontos > melhor.pontos
        || (candidato.pontos === melhor.pontos && candidato.abertas < melhor.abertas)) {
        melhor = candidato;
      }
    });
    return melhor; // null = nenhuma palavra combinou
  }

  /* ---------- migração: dados antigos ganham os campos novos ---------- */
  (function migrar() {
    let mudou = false;
    DB.setores.forEach(s => { if (!('responsavelId' in s)) { s.responsavelId = null; mudou = true; } });
    DB.usuarios.forEach(u => {
      if (u.perfil === 'funcionario' && !Array.isArray(u.palavrasChave)) { u.palavrasChave = []; mudou = true; }
    });
    if (mudou) salvarDB();
  })();

  /* =======================================================================
     SUPERVISOR · ABA FUNCIONÁRIOS: campo de palavras-chave + painel de edição
     ======================================================================= */
  const supAbaFuncionariosOriginal = supAbaFuncionarios;
  supAbaFuncionarios = function () {
    supAbaFuncionariosOriginal();

    const form = $('#form-cad-fn');
    const botao = form && form.querySelector('button[type="submit"]');
    if (form && botao) {
      botao.insertAdjacentHTML('beforebegin', `
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">Palavras-chave das funções (separe por vírgula)</label>
          <input name="palavras" placeholder="Ex.: banheiro, sanitário, vidros, jardim"
            class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
          <p class="text-[11px] text-slate-400 mt-1">As tarefas que citarem essas palavras serão designadas automaticamente a este funcionário.</p>
        </div>`);

      const original = form.onsubmit;
      form.onsubmit = e => {
        e.preventDefault();
        const palavras = lerPalavras(new FormData(form).get('palavras'));
        const antes = DB.usuarios.length;
        original(e);
        if (DB.usuarios.length > antes) {
          DB.usuarios[DB.usuarios.length - 1].palavrasChave = palavras;
          salvarDB();
          supAbaFuncionarios();
        }
      };
    }

    // Painel para editar as palavras-chave de quem já está cadastrado
    const funcs = DB.usuarios.filter(u => u.perfil === 'funcionario');
    $('#area-sup').insertAdjacentHTML('beforeend', `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-5 space-y-3">
        <h3 class="text-sm font-extrabold text-white">Funções e palavras-chave (designação automática)</h3>
        ${funcs.length ? funcs.map(f => {
          const cli = DB.clientes.find(c => c.id === f.clienteId);
          return `
          <div class="p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661] space-y-2">
            <div class="text-sm font-bold text-white">${esc(f.nome)} <span class="text-xs font-semibold text-orange-400">· ${cli ? esc(cli.nome) : 'Sem local'}</span></div>
            <div class="flex flex-wrap gap-2">
              <input data-palavras="${esc(f.id)}" value="${esc((f.palavrasChave || []).join(', '))}"
                placeholder="Ex.: banheiro, vidros, jardim"
                class="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
              <button data-salvar-palavras="${esc(f.id)}" class="px-4 py-2 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-extrabold cursor-pointer">Salvar</button>
            </div>
          </div>`;
        }).join('') : '<p class="text-xs text-slate-400">Nenhum funcionário cadastrado.</p>'}
      </div>`);

    document.querySelectorAll('[data-salvar-palavras]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.salvarPalavras;
        const f = DB.usuarios.find(u => u.id === id);
        const campo = document.querySelector('[data-palavras="' + id + '"]');
        if (!f || !campo) return;
        f.palavrasChave = lerPalavras(campo.value);
        salvarDB();
        toast('Palavras-chave de ' + f.nome + ' salvas!');
      };
    });
  };

  /* =======================================================================
     SUPERVISOR · ABA CLIENTES E SETORES: escolher/ver o responsável da tarefa
     ======================================================================= */
  const supAbaClientesOriginal = supAbaClientes;
  supAbaClientes = function () {
    supAbaClientesOriginal();

    const cli = DB.clientes.find(c => c.id === clienteSelecionadoId);
    if (!cli) return;
    const equipe = funcionariosDoCliente(cli.id);

    // 1) campo "Responsável" dentro do formulário de novo setor
    const form = $('#form-cad-setor');
    const botao = form && form.querySelector('button[type="submit"]');
    if (form && botao) {
      botao.insertAdjacentHTML('beforebegin', `
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">Quem executa esta tarefa?</label>
          <select name="responsavel" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none">
            <option value="auto">Automático (pela palavra-chave do funcionário)</option>
            <option value="livre">Livre (o primeiro a assumir fica responsável)</option>
            ${equipe.map(f => `<option value="${esc(f.id)}">${esc(f.nome)}</option>`).join('')}
          </select>
        </div>`);

      const original = form.onsubmit;
      form.onsubmit = e => {
        e.preventDefault();
        const escolha = new FormData(form).get('responsavel');
        const antes = DB.setores.length;
        original(e);
        if (DB.setores.length > antes) {
          const nova = DB.setores[DB.setores.length - 1];
          let aviso = 'Tarefa cadastrada: livre para qualquer funcionário assumir.';
          nova.responsavelId = null;
          if (escolha === 'auto') {
            const r = designarAutomatico(nova);
            if (r) {
              nova.responsavelId = r.func.id;
              aviso = 'Tarefa designada a ' + r.func.nome + ' (palavra-chave: ' + r.achadas.join(', ') + ').';
            } else {
              aviso = 'Nenhuma palavra-chave combinou: tarefa livre para qualquer funcionário assumir.';
            }
          } else if (escolha !== 'livre') {
            nova.responsavelId = escolha;
            aviso = 'Tarefa designada a ' + nomeUsuario(escolha) + '.';
          }
          salvarDB();
          toast(aviso);
          supAbaClientes();
        }
      };
    }

    // 2) painel para ver/trocar o responsável das tarefas já cadastradas
    const setores = DB.setores.filter(s => s.clienteId === cli.id);
    $('#area-sup').insertAdjacentHTML('beforeend', `
      <div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-extrabold text-white">Quem executa cada tarefa · ${esc(cli.nome)}</h3>
          <button id="btn-redesignar" class="px-3.5 py-2 rounded-xl bg-[#14284d] hover:bg-[#1b3566] border border-[#294578] text-xs font-bold text-slate-200 cursor-pointer">
            Aplicar palavras-chave às tarefas livres
          </button>
        </div>
        ${setores.length ? setores.map(s => {
          const iniciado = s.inicioMs != null;
          const concluido = s.fimMs != null;
          return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661]">
            <div class="text-sm font-bold text-white">${esc(s.nome)}
              <span class="text-xs font-semibold ${concluido ? 'text-emerald-300' : iniciado ? 'text-amber-300' : 'text-sky-300'}">
                · ${concluido ? 'concluída' : iniciado ? 'em andamento' : 'aguardando'}
              </span>
            </div>
            <select data-resp-setor="${s.id}" ${iniciado ? 'disabled' : ''}
              class="px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-xs font-bold text-white outline-none ${iniciado ? 'opacity-60' : ''}">
              <option value="">Livre (qualquer um assume)</option>
              ${equipe.map(f => `<option value="${esc(f.id)}" ${s.responsavelId === f.id ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}
            </select>
          </div>`;
        }).join('') : '<p class="text-xs text-slate-400">Nenhuma tarefa cadastrada para este cliente.</p>'}
        <p class="text-[11px] text-slate-400">O responsável só pode ser trocado antes de a tarefa ser iniciada.</p>
      </div>`);

    document.querySelectorAll('[data-resp-setor]').forEach(sel => {
      sel.onchange = () => {
        const s = DB.setores.find(x => x.id === Number(sel.dataset.respSetor));
        if (!s || s.inicioMs != null) return;
        s.responsavelId = sel.value || null;
        salvarDB();
        toast(s.responsavelId ? 'Tarefa designada a ' + nomeUsuario(s.responsavelId) + '.' : 'Tarefa liberada para todos.');
      };
    });

    $('#btn-redesignar').onclick = () => {
      let n = 0;
      setores.filter(s => !s.responsavelId && s.inicioMs == null).forEach(s => {
        const r = designarAutomatico(s);
        if (r) { s.responsavelId = r.func.id; n++; }
      });
      salvarDB();
      toast(n ? n + ' tarefa(s) designada(s) pelas palavras-chave.' : 'Nenhuma tarefa livre combinou com as palavras-chave.');
      supAbaClientes();
    };
  };

  /* =======================================================================
     FUNCIONÁRIO: vê TODAS as tarefas do cliente, mas só age nas dele
     ======================================================================= */
  renderFuncionario = function () {
    limparTimer();
    const todas = DB.setores.filter(s => s.clienteId === sessao.clienteId);
    const cli = DB.clientes.find(c => c.id === sessao.clienteId);

    const minhas = todas.filter(s => s.responsavelId === sessao.id);
    const livres = todas.filter(s => !s.responsavelId);
    const outras = todas.filter(s => s.responsavelId && s.responsavelId !== sessao.id);

    const cartao = s => {
      const meu = s.responsavelId === sessao.id;
      const livre = !s.responsavelId;
      const iniciado = s.inicioMs != null;
      const concluido = s.fimMs != null;
      const emExecucao = iniciado && !concluido;

      let botao;
      if (concluido) {
        botao = `<button disabled class="w-full py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 font-extrabold text-sm cursor-not-allowed">Trabalho finalizado</button>`;
      } else if (!meu && !livre) {
        botao = `<div class="w-full py-3 rounded-xl bg-slate-800/60 border border-slate-700 text-slate-300 font-bold text-xs text-center">Designada a ${esc(nomeUsuario(s.responsavelId))} · somente visualização</div>`;
      } else if (!iniciado) {
        botao = `<button onclick="iniciarSetor(${s.id})" class="w-full py-3.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-extrabold text-sm cursor-pointer">${livre ? 'Assumir e iniciar trabalho' : 'Iniciar trabalho'}</button>`;
      } else {
        botao = `<button onclick="finalizarSetor(${s.id})" class="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm cursor-pointer">Finalizar trabalho</button>`;
      }

      const selo = livre
        ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-500/20 text-violet-300">Livre</span>'
        : meu
          ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#f97316]/20 text-orange-300">Sua tarefa</span>'
          : `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-500/20 text-slate-300">${esc(nomeUsuario(s.responsavelId))}</span>`;

      return `
        <div class="bg-[#08162e] border ${meu ? 'border-[#f97316]/50' : 'border-[#1c3258]'} rounded-2xl p-5 space-y-4 ${!meu && !livre ? 'opacity-80' : ''}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-lg font-extrabold text-white">${esc(s.nome)}</h2>
              ${s.instrucao ? `<p class="text-xs text-slate-400">${esc(s.instrucao)}</p>` : ''}
            </div>
            <div class="flex items-center gap-2">
              ${selo}
              <span class="px-3 py-1 rounded-full text-xs font-bold ${concluido ? 'bg-emerald-500/20 text-emerald-300' : emExecucao ? 'bg-amber-400/20 text-amber-300' : 'bg-sky-500/20 text-sky-300'}">
                ${concluido ? 'Concluído' : emExecucao ? 'Em andamento' : 'Pendente'}
              </span>
            </div>
          </div>

          ${botao}

          <div class="p-3 rounded-xl bg-[#0c1d3a] border border-[#1f3661] text-xs font-bold">
            ${concluido
              ? `<span class="text-emerald-300">Serviço executado em ${formatarCronometro(s.inicioMs, s.fimMs)} minutos</span>`
              : emExecucao
                ? `<span class="text-amber-300">Tempo em execução: <span id="crono-${s.id}">${formatarCronometro(s.inicioMs, null)}</span></span>`
                : `<span class="text-slate-400">Tempo: 00:00 (aguardando início)</span>`}
          </div>

          <div class="space-y-2">
            <div class="text-xs font-extrabold uppercase text-slate-300">Checklist do Setor</div>
            ${s.checklist.map(it => `
              <button type="button" onclick="alternarItem(${s.id}, ${it.id})" ${emExecucao && meu ? '' : 'disabled'}
                class="w-full px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between transition ${it.feito ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200' : 'bg-[#112445] border-[#253f6e] text-slate-200'} ${emExecucao && meu ? 'cursor-pointer hover:border-[#f97316]' : 'opacity-75 cursor-not-allowed'}">
                <span>${esc(it.rotulo)}</span>
                <span class="text-xs font-extrabold">${it.feito ? '✔ FEITO' : 'PENDENTE'}</span>
              </button>`).join('')}
          </div>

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
        </div>
        <div class="text-xs text-slate-400">Você vê todas as tarefas do local, mas só executa as suas.</div>
      </div>

      <div class="space-y-6">
        ${secao('Minhas tarefas', minhas, 'designadas a você')}
        ${secao('Tarefas livres', livres, 'quem clicar primeiro assume')}
        ${secao('Tarefas dos colegas', outras, 'somente visualização')}
        ${todas.length ? '' : '<div class="bg-[#08162e] border border-[#1c3258] rounded-2xl p-6 text-center text-sm text-slate-400">Nenhum setor designado para este local.</div>'}
      </div>`;

    const rodando = todas.filter(s => s.inicioMs != null && s.fimMs == null);
    if (rodando.length) {
      timerHandle = setInterval(() => {
        rodando.forEach(s => {
          const el = $('#crono-' + s.id);
          if (el) el.textContent = formatarCronometro(s.inicioMs, null);
        });
      }, 1000);
    }
  };

  /* ---------- ações do funcionário: agora respeitam o responsável ---------- */
  function podeAgir(s) {
    if (s.responsavelId && s.responsavelId !== sessao.id) {
      toast('Esta tarefa está designada a ' + nomeUsuario(s.responsavelId) + '.', 'err');
      return false;
    }
    return true;
  }

  iniciarSetor = function (setorId) {
    const s = DB.setores.find(x => x.id === setorId);
    if (!s || s.inicioMs != null || !podeAgir(s)) return;
    if (!s.responsavelId) s.responsavelId = sessao.id;   // tarefa livre: quem assume vira o responsável
    s.inicioMs = Date.now();
    salvarDB();
    toast('Trabalho iniciado!');
    renderFuncionario();
  };

  finalizarSetor = function (setorId) {
    const s = DB.setores.find(x => x.id === setorId);
    if (!s || s.inicioMs == null || s.fimMs != null || !podeAgir(s)) return;
    s.fimMs = Date.now();
    s.concluidoPor = sessao.nome;
    salvarDB();
    toast('Serviço executado em ' + formatarCronometro(s.inicioMs, s.fimMs) + ' minutos!');
    renderFuncionario();
    solicitarCamera(setorId);
  };

  alternarItem = function (setorId, itemId) {
    const s = DB.setores.find(x => x.id === setorId);
    if (!s || s.inicioMs == null || s.fimMs != null || !podeAgir(s)) return;
    const it = s.checklist.find(i => i.id === itemId);
    if (!it) return;
    it.feito = !it.feito;
    salvarDB();
    renderFuncionario();
  };
})();

/* =========================================================================
   SUPERVISORES GERAIS — cadastrar, listar e remover (aba Funcionários)
   ========================================================================= */
(function () {
  if (typeof DB === 'undefined' || typeof salvarDB !== 'function') return;

  const anterior = supAbaFuncionarios;
  supAbaFuncionarios = function () {
    anterior();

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
              ${s.id !== sessao.id && sups.length > 1
                ? `<button data-rem-sup="${esc(s.id)}" class="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-xs font-bold cursor-pointer">Remover</button>`
                : ''}
            </div>`).join('')}
        </div>

        <form id="form-cad-sup" class="space-y-3 pt-4 border-t border-[#1c3258]">
          <div class="text-xs font-extrabold uppercase text-white">Cadastrar novo Supervisor Geral</div>
          <div class="grid sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">Nome completo*</label>
              <input name="nome" required placeholder="Nome do supervisor" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">Telefone / WhatsApp</label>
              <input name="tel" placeholder="(85) 99999-9999" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">Usuário de login*</label>
              <input name="usuario" required autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Ex.: carla" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">Senha*</label>
              <input name="senha" type="password" minlength="4" required placeholder="Mínimo 4 caracteres" class="w-full px-3 py-2 rounded-xl bg-[#112445] border border-[#253f6e] text-sm text-white outline-none focus:border-[#f97316]">
            </div>
          </div>
          <button type="submit" class="px-5 py-2.5 rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-extrabold cursor-pointer">
            Cadastrar Supervisor
          </button>
        </form>
      </div>`);

    $('#form-cad-sup').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const usuario = fd.get('usuario').trim();
      if (DB.usuarios.some(u => u.usuario.toLowerCase() === usuario.toLowerCase())) {
        toast('Este usuário já existe.', 'err');
        return;
      }
      DB.usuarios.push({
        id: 'u-sup-' + Date.now(),
        usuario,
        senha: fd.get('senha'),
        perfil: 'supervisor',
        nome: fd.get('nome').trim(),
        cargo: 'Supervisor Geral',
        clienteId: null,
        cpf: '',
        tel: fd.get('tel').trim()
      });
      salvarDB();
      toast('Supervisor cadastrado!');
      supAbaFuncionarios();
    };

    document.querySelectorAll('[data-rem-sup]').forEach(btn => {
      btn.onclick = () => {
        const alvo = DB.usuarios.find(u => u.id === btn.dataset.remSup);
        if (!alvo || !confirm('Remover o supervisor ' + alvo.nome + '?')) return;
        if (DB.usuarios.filter(u => u.perfil === 'supervisor').length <= 1) return;
        DB.usuarios = DB.usuarios.filter(u => u.id !== alvo.id);
        salvarDB();
        toast('Supervisor removido.');
        supAbaFuncionarios();
      };
    });
  };
})();
