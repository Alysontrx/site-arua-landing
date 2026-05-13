// ARUA - BARBEARIA PREMIUM
// Lógica de Agendamento v6.0 (Renomeado para evitar cache)

document.addEventListener('DOMContentLoaded', () => {
    console.log("ARUA Booking Wizard v6.3 carregado!");
    // 1. CONFIGURAÇÃO SUPABASE - SÃO PAULO (ALTA VELOCIDADE)
    const SUPABASE_URL = 'https://mjzudvrtvptfflncqsbx.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qenVkdnJ0dnB0ZmZsbmNxc2J4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2MDMxMTAsImV4cCI6MjA5NDE3OTExMH0.Yu6YF3Vp50s5EJTxeUpLr77SRwZl3T7UrJEduTTMvP0';
    const { createClient } = supabase;
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // 2. ANIMAÇÕES
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => { if (entry.isIntersecting) entry.target.classList.add('active'); });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

    // 3. ESTADO
    let currentStep = 1;
    let branches = [];
    let selectedBranchId = '';
    let currentServices = [];
    let currentProducts = [];
    let barbers = [];
    let currentMonth = new Date().getMonth();
    let currentYear = new Date().getFullYear();

    let bookingData = {
        professionalId: null, professionalName: '',
        serviceId: null, serviceName: '', price: 0,
        date: '', time: '', selectedProducts: [],
        customerName: '', customerPhone: ''
    };

    const getEl = (id) => document.getElementById(id);

    // 4. INICIALIZAÇÃO
    async function init() {
        try {
            console.log("Buscando unidades...");
            const { data, error } = await client.from('Branch').select('*');
            
            if (error) {
                console.error("Erro Supabase:", error);
                throw error;
            }
            
            branches = data || [];
            
            if (branches.length > 0) {
                const savedUnit = localStorage.getItem('arua_selected_unit');
                const unitExists = branches.find(b => b.id === savedUnit);
                
                if (savedUnit && unitExists) {
                    selectedBranchId = savedUnit;
                } else {
                    // Por padrão, usa a primeira unidade (Arujá)
                    selectedBranchId = branches[0].id;
                    
                    // Opcional: mostra o overlay apenas se for a PRIMEIRA vez absoluta
                    if (!localStorage.getItem('arua_visited')) {
                        showUnitSelectionOverlay();
                        localStorage.setItem('arua_visited', 'true');
                    }
                }
                
                renderUnitSelector();
                updateDynamicLinks();
                await refreshData();
                setupStaticUnitCards();
            } else {
                console.warn("Nenhuma unidade encontrada.");
                const currentUnitText = getEl('current-unit');
                if (currentUnitText) currentUnitText.innerText = "Nenhuma Unidade";
            }
        } catch (e) { 
            console.error("Erro na inicialização:", e);
            const currentUnitText = getEl('current-unit');
            if (currentUnitText) currentUnitText.innerText = "Erro ao Carregar";
            alert("Erro ao conectar ao Supabase: " + e.message);
        }

            // Recuperar dados salvos do cliente
        const savedName = localStorage.getItem('arua_customer_name');
        const savedPhone = localStorage.getItem('arua_customer_phone');
        const savedBirth = localStorage.getItem('arua_customer_birth');
        if (savedName && getEl('booking-name')) getEl('booking-name').value = savedName;
        if (savedPhone && getEl('booking-phone')) getEl('booking-phone').value = savedPhone;
        if (savedBirth && getEl('booking-birth')) getEl('booking-birth').value = savedBirth;

        // Phone Mask Setup
        const phoneInput = getEl('booking-phone');
        if (phoneInput) {
            phoneInput.addEventListener('input', (e) => {
                let value = e.target.value.replace(/\D/g, ""); // Remove tudo que não é dígito
                if (value.length > 11) value = value.slice(0, 11); // Limita a 11 dígitos
                
                // Aplica a máscara (11) 99999-9999
                if (value.length > 10) {
                    value = value.replace(/^(\d{2})(\d{5})(\d{4}).*/, "($1) $2-$3");
                } else if (value.length > 6) {
                    value = value.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, "($1) $2-$3");
                } else if (value.length > 2) {
                    value = value.replace(/^(\d{2})(\d{0,5}).*/, "($1) $2");
                } else if (value.length > 0) {
                    value = value.replace(/^(\d{0,2}).*/, "($1");
                }
                
                e.target.value = value;
            });
        }
    }

    function showUnitSelectionOverlay() {
        const overlay = getEl('unit-selection-overlay');
        const list = getEl('overlay-unit-list');
        if (!overlay || !list) return;

        overlay.classList.add('active');
        document.body.style.overflow = 'hidden'; // Trava o scroll

        list.innerHTML = branches.map(b => `
            <div class="overlay-unit-card" data-id="${b.id}">
                <h3>${b.name}</h3>
                <p>Clique para selecionar esta unidade</p>
            </div>
        `).join('');

        list.querySelectorAll('.overlay-unit-card').forEach(card => {
            card.onclick = () => {
                const id = card.getAttribute('data-id');
                selectUnit(id);
                overlay.classList.remove('active');
                document.body.style.overflow = ''; // Destrava o scroll
            };
        });
    }

    function setupStaticUnitCards() {
        document.querySelectorAll('.unit-card-premium[data-unit-name]').forEach(card => {
            card.onclick = () => {
                const unitName = card.getAttribute('data-unit-name');
                const branch = branches.find(b => b.name.toLowerCase().includes(unitName.toLowerCase()));
                if (branch) {
                    selectUnit(branch.id);
                    // Scroll suave para o topo para ver as mudanças
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            };
        });
    }

    async function selectUnit(id) {
        selectedBranchId = id;
        localStorage.setItem('arua_selected_unit', id);
        renderUnitSelector();
        updateDynamicLinks();
        await refreshData();
    }

    function updateDynamicLinks() {
        const activeBranch = branches.find(b => b.id === selectedBranchId);
        const wppBtn = getEl('dynamic-wpp-btn');
        if (activeBranch && wppBtn) {
            let phone = activeBranch.phone;
            // Force correct phone numbers based on branch name just in case the DB has the wrong ones
            if (activeBranch.name.toLowerCase().includes('aruj')) {
                phone = '551125989110';
            } else if (activeBranch.name.toLowerCase().includes('mogi')) {
                phone = '5511945162469';
            } else if (!phone) {
                phone = '551125989110'; // fallback geral
            }
            // Remove caracteres nao numericos do telefone
            const cleanPhone = phone.replace(/\D/g, '');
            wppBtn.href = `https://wa.me/${cleanPhone}`;
        }
    }

    function renderUnitSelector() {
        const wrapper = getEl('unit-selector-custom');
        const trigger = wrapper ? wrapper.querySelector('.select-trigger') : null;
        const optionsContainer = getEl('custom-options');
        const currentUnitText = getEl('current-unit');

        if (!wrapper || !optionsContainer || !currentUnitText) return;

        // Limpa opções existentes
        optionsContainer.innerHTML = branches.map(b => `
            <div class="select-option ${selectedBranchId === b.id ? 'selected' : ''}" data-id="${b.id}">
                ${b.name}
            </div>
        `).join('');

        // Atualiza texto atual
        const activeBranch = branches.find(b => b.id === selectedBranchId);
        if (activeBranch) currentUnitText.innerText = activeBranch.name;

        // Toggle menu
        trigger.onclick = (e) => {
            e.stopPropagation();
            wrapper.classList.toggle('active');
        };

        // Clique fora fecha o menu
        document.addEventListener('click', () => wrapper.classList.remove('active'));

        // Seleção de opção
        optionsContainer.querySelectorAll('.select-option').forEach(opt => {
            opt.onclick = async (e) => {
                const id = opt.getAttribute('data-id');
                selectedBranchId = id;
                localStorage.setItem('arua_selected_unit', id);
                wrapper.classList.remove('active');
                currentUnitText.innerText = opt.innerText;
                
                // Atualiza classes de selecionado
                optionsContainer.querySelectorAll('.select-option').forEach(o => o.classList.remove('selected'));
                opt.classList.add('selected');

                await refreshData();
            };
        });
    }

    async function refreshData() {
        try {
            const [sRes, pRes, uRes] = await Promise.all([
                client.from('Service').select('*').eq('branchId', selectedBranchId),
                client.from('Product').select('*').eq('branchId', selectedBranchId),
                client.from('User').select('id, name, role, imageUrl').eq('branchId', selectedBranchId).eq('role', 'BARBER')
            ]);

            if (sRes.error) throw sRes.error;
            if (pRes.error) throw pRes.error;
            if (uRes.error) throw uRes.error;

            currentServices = sRes.data || [];
            currentProducts = pRes.data || [];
            barbers = uRes.data || [];

            renderMainServices();
            renderMainProducts();
            
            if(currentStep === 1) renderStepData();

        } catch (err) { 
            console.error("Erro ao carregar dados:", err);
        }
    }

    function renderMainServices() {
        const grid = getEl('services-grid');
        if (grid) grid.innerHTML = currentServices.map(s => `
            <div class="card animate-fade">
                <div>
                    <h3>${s.name}</h3>
                    <div class="price-tag">R$ ${s.price.toFixed(2)}</div>
                </div>
                <div class="meta">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    <span>${s.duration} MIN</span>
                </div>
            </div>
        `).join('');
    }

    function renderMainProducts() {
        const grid = getEl('products-grid');
        if (grid) grid.innerHTML = currentProducts.map(p => `
            <div class="card animate-fade">
                <span class="badge">${p.category}</span>
                <div>
                    <h3>${p.name}</h3>
                    <div class="price-tag">R$ ${p.price.toFixed(2)}</div>
                </div>
                <div class="meta">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7"/></svg>
                    <span>Produto Original</span>
                </div>
            </div>
        `).join('');
    }

    // 5. NAVEGAÇÃO
    window.goToStep = (step) => {
        const currentStepEl = document.querySelector(`.step[data-step="${currentStep}"]`);
        const nextStepEl = document.querySelector(`.step[data-step="${step}"]`);
        
        if (currentStepEl && step !== currentStep) {
            currentStepEl.classList.add('exit');
            setTimeout(() => {
                currentStepEl.classList.remove('active', 'exit');
                if (nextStepEl) {
                    nextStepEl.classList.add('active');
                }
            }, 400);
        } else if (nextStepEl) {
            nextStepEl.classList.add('active');
        }

        document.querySelectorAll('.progress-step').forEach(s => s.classList.remove('active'));
        for(let i=1; i<=step; i++) {
            const p = document.querySelector(`.progress-step[data-step="${i}"]`);
            if (p) p.classList.add('active');
        }
        
        currentStep = step;
        
        // Modal buttons visibility
        const isLastStep = currentStep === 7;
        const navContainer = document.querySelector('.modal-content > div:last-child');
        if (navContainer) navContainer.style.display = isLastStep ? 'none' : 'flex';

        if(getEl('prev-step')) getEl('prev-step').style.display = (currentStep === 1 || isLastStep) ? 'none' : 'block';
        if(getEl('next-step')) getEl('next-step').style.display = (currentStep >= 5 || isLastStep) ? 'none' : 'block';
        if(getEl('confirm-booking')) getEl('confirm-booking').style.display = currentStep === 6 ? 'block' : 'none';
        
        renderStepData();
    };

    function renderStepData() {
        const profList = getEl('professional-list');
        const servList = getEl('booking-service-list');
        const prodList = getEl('booking-product-list');
        const summaryEl = getEl('booking-summary');

        if (currentStep === 1 && profList) {
            profList.innerHTML = barbers.map(b => `
                <div class="selection-card ${bookingData.professionalId === b.id ? 'selected' : ''}" onclick="window.selectProfessional('${b.id}', '${b.name}')">
                    <div class="avatar">
                        ${b.imageUrl ? `<img src="${b.imageUrl}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">` : b.name.charAt(0).toUpperCase()}
                    </div>
                    <div class="name">${b.name}</div>
                </div>
            `).join('');
        } else if (currentStep === 2 && servList) {
            servList.innerHTML = currentServices.map(s => {
                const price = s.price || 0;
                return `
                <div class="selection-card ${bookingData.serviceId === s.id ? 'selected' : ''}" onclick="window.selectService('${s.id}', '${s.name}', ${price})">
                    <div style="font-weight: 700;">${s.name}</div>
                    <div style="color: var(--accent);">R$ ${parseFloat(price).toFixed(2)}</div>
                </div>
            `}).join('');
        } else if (currentStep === 3) { renderCalendar(); }
        else if (currentStep === 4) { renderTimeSlots(); }
        else if (currentStep === 5 && prodList) {
            let html = `<div class="selection-card ${bookingData.selectedProducts.length === 0 ? 'selected' : ''}" onclick="window.clearProducts()">
                <div style="font-weight: 800; color: var(--accent);">Não, obrigado</div>
                <div style="font-size: 0.7rem;">Desejo apenas o serviço</div>
            </div>`;
            html += currentProducts.map(p => {
                const isSelected = bookingData.selectedProducts.find(sp => sp.id === p.id);
                return `<div class="selection-card ${isSelected ? 'selected' : ''}" onclick="window.toggleProduct('${p.id}', '${p.name}', ${p.price})">
                    <div style="font-weight: 700;">${p.name}</div>
                    <div style="color: var(--accent);">R$ ${p.price.toFixed(2)}</div>
                </div>`;
            }).join('');
            prodList.innerHTML = html;
        } else if (currentStep === 6 && summaryEl) {
            let total = bookingData.price; bookingData.selectedProducts.forEach(p => total += p.price);
            summaryEl.innerHTML = `
                <div style="padding: 1.5rem; line-height: 1.8;">
                    <p><strong>Barbeiro:</strong> ${bookingData.professionalName}</p>
                    <p><strong>Serviço:</strong> ${bookingData.serviceName}</p>
                    <p><strong>Data:</strong> ${bookingData.date.split('-').reverse().join('/')} às ${bookingData.time}</p>
                    ${bookingData.selectedProducts.length > 0 ? `<p><strong>Extras:</strong> ${bookingData.selectedProducts.map(p=>p.name).join(', ')}</p>` : ''}
                    <div style="margin-top: 1rem; border-top: 1px solid var(--border); padding-top: 1rem; font-size: 1.3rem; color: var(--accent);">
                        <strong>Total: R$ ${total.toFixed(2)}</strong>
                    </div>
                </div>
            `;
        }
    }

    function renderCalendar() {
        const calDays = getEl('calendar-days');
        const calMonth = getEl('calendar-month-year');
        if (!calDays || !calMonth) return;
        const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        calMonth.innerText = `${months[currentMonth]} ${currentYear}`;
        const firstDay = new Date(currentYear, currentMonth, 1).getDay();
        const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
        const today = new Date(); today.setHours(0,0,0,0);
        let html = '';
        for (let i = 0; i < firstDay; i++) html += '<div class="calendar-day disabled"></div>';
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dateObj = new Date(currentYear, currentMonth, day);
            html += `<div class="calendar-day ${dateObj < today ? 'disabled' : ''} ${bookingData.date === dateStr ? 'selected' : ''}" onclick="window.selectDate('${dateStr}')">${day}</div>`;
        }
        calDays.innerHTML = html;
    }

    function renderTimeSlots() {
        const grid = getEl('time-slots');
        if (!grid) return;
        const slots = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
        const now = new Date();
        const isToday = bookingData.date === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        grid.innerHTML = slots.map(t => {
            const [h, m] = t.split(':').map(Number);
            const slotTime = new Date(); slotTime.setHours(h, m, 0, 0);
            if (isToday && slotTime < now) return ''; 
            return `<div class="time-slot ${bookingData.time === t ? 'selected' : ''}" onclick="window.selectTime('${t}')">${t}</div>`;
        }).join('');
    }

    // Ações (Removido auto-advance para respeitar o botão "Próximo")
    window.selectDate = (date) => { bookingData.date = date; renderCalendar(); };
    window.selectTime = (time) => { bookingData.time = time; renderTimeSlots(); };
    window.selectProfessional = (id, name) => { bookingData.professionalId = id; bookingData.professionalName = name; renderStepData(); };
    window.selectService = (id, name, price) => { bookingData.serviceId = id; bookingData.serviceName = name; bookingData.price = price; renderStepData(); };
    window.clearProducts = () => { bookingData.selectedProducts = []; window.goToStep(6); };
    window.toggleProduct = (id, name, price) => {
        const idx = bookingData.selectedProducts.findIndex(p => p.id === id);
        if (idx > -1) bookingData.selectedProducts.splice(idx, 1);
        else bookingData.selectedProducts.push({ id, name, price });
        renderStepData();
        const nextBtn = getEl('next-step');
        if(nextBtn) nextBtn.style.display = 'block';
    };

    if(getEl('prev-month')) getEl('prev-month').onclick = () => { currentMonth--; if(currentMonth<0){currentMonth=11;currentYear--;} renderCalendar(); };
    if(getEl('next-month')) getEl('next-month').onclick = () => { currentMonth++; if(currentMonth>11){currentMonth=0;currentYear++;} renderCalendar(); };

    if(getEl('next-step')) getEl('next-step').onclick = () => {
        console.log("Clique no botão Próximo. Passo atual:", currentStep);
        // Validação simples antes de avançar
        if (currentStep === 1 && !bookingData.professionalId) return alert('Por favor, selecione um profissional.');
        if (currentStep === 2 && !bookingData.serviceId) return alert('Por favor, selecione um serviço.');
        if (currentStep === 3 && !bookingData.date) return alert('Por favor, selecione uma data.');
        if (currentStep === 4 && !bookingData.time) return alert('Por favor, selecione um horário.');
        
        console.log("Avançando para o passo:", currentStep + 1);
        window.goToStep(currentStep + 1);
    };
    if(getEl('prev-step')) getEl('prev-step').onclick = () => window.goToStep(currentStep - 1);

    if(getEl('confirm-booking')) {
        getEl('confirm-booking').onclick = async () => {
            const name = getEl('booking-name').value;
            const phone = getEl('booking-phone').value;
            const birthDate = getEl('booking-birth').value;
            
            if (!name || phone.length < 10 || !birthDate) {
                return alert('Por favor, preencha nome, telefone e data de nascimento.');
            }

            const btn = getEl('confirm-booking');
            const btnText = btn.querySelector('.btn-text');
            const originalText = btnText.innerText;
            
            // Loading State
            btn.disabled = true;
            btnText.innerHTML = '<span class="loader"></span>Confirmando...';

            try {
                // 1. Check if client exists or create new
                let clientId;
                
                const { data: existingClients, error: fetchErr } = await client
                    .from('Client')
                    .select('id')
                    .eq('phone', phone)
                    .limit(1);

                if (existingClients && existingClients.length > 0) {
                    clientId = existingClients[0].id;
                } else {
                    const now = new Date().toISOString();
                    const { data: newClient, error: cErr } = await client
                        .from('Client')
                        .insert([{ 
                            id: crypto.randomUUID(),
                            name, 
                            phone, 
                            birthDate: birthDate,
                            email: `${name.toLowerCase().replace(/\s/g, '')}${Date.now()}@site.com`, 
                            branchId: selectedBranchId,
                            createdAt: now,
                            updatedAt: now
                        }])
                        .select();
                        
                    if (cErr) throw cErr;
                    if (!newClient || newClient.length === 0) throw new Error("O cadastro do cliente falhou.");
                    
                    clientId = newClient[0].id;
                }

                // 2. Create Appointment
                const nowApp = new Date().toISOString();
                const { error: aErr } = await client.from('Appointment').insert([{ 
                    id: crypto.randomUUID(),
                    clientId: clientId, 
                    barberId: bookingData.professionalId, 
                    service: bookingData.serviceId, 
                    branchId: selectedBranchId, 
                    date: new Date(`${bookingData.date}T${bookingData.time}:00`).toISOString(), 
                    price: bookingData.price, 
                    status: 'SCHEDULED',
                    createdAt: nowApp,
                    updatedAt: nowApp
                }]);

                if (aErr) throw aErr;

                // 3. Success!
                localStorage.setItem('arua_customer_name', name);
                localStorage.setItem('arua_customer_phone', phone);
                localStorage.setItem('arua_customer_birth', birthDate);
                window.goToStep(7);
                
            } catch (err) { 
                console.error("Erro no agendamento:", err);
                const message = err.message || 'Erro desconhecido';
                const details = err.details ? `\n\nDetalhes: ${err.details}` : '';
                const hint = err.hint ? `\n\nDica: ${err.hint}` : '';
                
                alert(`Ocorreu um erro ao processar sua reserva:\n${message}${details}${hint}`); 
                
                btn.disabled = false;
                btnText.innerText = originalText;
            }
        };
    }

    // 6. FECHAR MODAL
    const closeModal = () => {
        const modal = getEl('booking-modal');
        if (modal) {
            modal.classList.remove('active');
            // Pequeno delay para resetar o estado após a animação de saída
            setTimeout(() => {
                if(window.goToStep) window.goToStep(1);
                // Limpar campos se necessário
                const nameInput = getEl('booking-name');
                const phoneInput = getEl('booking-phone');
                const birthInput = getEl('booking-birth');
                if(nameInput && !localStorage.getItem('arua_customer_name')) nameInput.value = '';
                if(phoneInput && !localStorage.getItem('arua_customer_phone')) phoneInput.value = '';
                if(birthInput && !localStorage.getItem('arua_customer_birth')) birthInput.value = '';
            }, 500);
        }
    };

    if (getEl('close-modal')) {
        getEl('close-modal').onclick = closeModal;
    }

    // Fechar ao clicar fora do modal-content
    const modal = getEl('booking-modal');
    if (modal) {
        modal.onclick = (e) => {
            if (e.target === modal) closeModal();
        };
    }

    // Scroll Reveal Observer
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

    // Active Nav Link on Scroll
    window.addEventListener('scroll', () => {
        let current = '';
        const sections = document.querySelectorAll('section');
        const navLinks = document.querySelectorAll('.nav-links li a');
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            if (pageYOffset >= sectionTop - 100) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href').includes(current)) {
                link.classList.add('active');
            }
        });
    });

    // Custom Smooth Scroll for Nav Links
    document.querySelectorAll('.nav-links a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            const targetElement = document.querySelector(targetId);
            
            if (targetElement) {
                const offsetPosition = targetElement.offsetTop - 80;
                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });

    init();
});
