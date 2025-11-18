// ===============================================
// CONSTANTES Y SELECTORES DOM
// ===============================================
const BASE_URL = 'https://www.cheapshark.com/api/1.0';
let currentPage = 0;
let currentSearchTitle = ''; // Para mantener el estado de búsqueda

const gamesGrid = document.getElementById('games-grid');
const loadingIndicator = document.getElementById('loading-indicator');
const errorMessage = document.getElementById('error-message');
const loadMoreButton = document.getElementById('load-more-button');

const searchInput = document.getElementById('search-input');
const searchButton = document.getElementById('search-button');
const storeFilter = document.getElementById('store-filter');
const sortOrder = document.getElementById('sort-order');

// Modal elementos
const detailModal = document.getElementById('detail-modal');
const closeModalButton = document.getElementById('close-modal-button');
const modalTitle = document.getElementById('modal-title');
const modalContent = document.getElementById('modal-content');


// ===============================================
// FUNCIONES DE RENDERIZADO
// ===============================================

/**
 * Genera el HTML para una tarjeta de videojuego.
 * @param {object} deal - Objeto de oferta de CheapShark.
 * @returns {string} HTML de la tarjeta.
 */
function createGameCardHTML(deal) {
    const originalPrice = parseFloat(deal.normalPrice);
    const salePrice = parseFloat(deal.salePrice);
    const discount = Math.round(((originalPrice - salePrice) / originalPrice) * 100);

    return `
        <div class="bg-white rounded-xl shadow-lg hover:shadow-2xl transition-shadow duration-300 overflow-hidden transform hover:scale-[1.02]">
            <img src="${deal.thumb}" alt="${deal.title}" class="w-full h-40 object-cover">
            <div class="p-4">
                <h3 class="text-lg font-bold truncate mb-1">${deal.title}</h3>
                
                <div class="flex justify-between items-baseline mb-3">
                    <span class="text-sm line-through text-gray-500">$${originalPrice.toFixed(2)}</span>
                    <span class="text-2xl font-extrabold text-red-600">$${salePrice.toFixed(2)}</span>
                </div>
                
                <div class="bg-green-500 text-white text-center py-1 rounded-full font-semibold mb-3">
                    -${discount}% Descuento
                </div>
                
                <button onclick="openDetailModal('${deal.dealID}')"
                        class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 rounded-lg transition duration-200">
                    Ver detalle
                </button>
            </div>
        </div>
    `;
}

/**
 * Renderiza dinámicamente las tarjetas de videojuegos en el grid.
 * @param {Array<object>} deals - Lista de ofertas a renderizar.
 * @param {boolean} append - Indica si se debe añadir o reemplazar el contenido.
 */
function renderGameCards(deals, append = false) {
    if (!append) {
        gamesGrid.innerHTML = ''; // Limpiar correctamente el contenedor
    }

    if (deals.length === 0 && !append) {
        gamesGrid.innerHTML = '<p class="col-span-full text-center text-xl text-gray-600 p-8">No se encontraron ofertas con los criterios seleccionados.</p>';
        loadMoreButton.classList.add('hidden');
        return;
    }

    const html = deals.map(createGameCardHTML).join('');
    gamesGrid.insertAdjacentHTML('beforeend', html);
}


// ===============================================
// MANEJO DE LA API (ASYNC/AWAIT & TRY...CATCH)
// ===============================================

/**
 * Realiza la carga inicial o la carga de "Ver más" de ofertas.
 * @param {boolean} isNewSearch - Indica si es una nueva búsqueda, filtro u ordenamiento.
 */
async function fetchDeals(isNewSearch = false) {
    // Si es una nueva operación, reiniciamos la paginación y la cuadrícula
    if (isNewSearch) {
        currentPage = 0;
        currentSearchTitle = ''; // Si aplicamos filtro/orden, limpiamos el título de búsqueda
        gamesGrid.innerHTML = '';
        loadMoreButton.classList.add('hidden');
    }

    // 1. Mostrar indicador de carga y ocultar errores
    loadingIndicator.classList.remove('hidden');
    errorMessage.classList.add('hidden');

    let url = `${BASE_URL}/deals?pageSize=20&pageNumber=${currentPage}`;
    
    // Aplicar filtros de ordenamiento y tienda
    url += `&sortBy=${sortOrder.value}`;
    if (storeFilter.value) {
        url += `&storeID=${storeFilter.value}`;
    }

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
        }

        const data = await response.json();
        
        // 2. Renderizar (añadiendo si no es una nueva búsqueda)
        renderGameCards(data, !isNewSearch);

        // 3. Gestionar botón "Ver más"
        if (data.length > 0) {
            currentPage++;
            loadMoreButton.classList.remove('hidden');
        } else {
            loadMoreButton.classList.add('hidden');
        }
        
    } catch (error) {
        // 4. Manejo de Errores
        console.error("Error al obtener ofertas:", error);
        document.getElementById('error-text').textContent = `Fallo al cargar datos: ${error.message}`;
        errorMessage.classList.remove('hidden');
        loadMoreButton.classList.add('hidden');
        
    } finally {
        // 5. Ocultar indicador de carga
        loadingIndicator.classList.add('hidden');
    }
}

/**
 * Busca juegos por título y muestra las ofertas.
 */
async function handleSearch() {
    const title = searchInput.value.trim();
    if (title === '') return;

    // Resetear el estado de filtros/ordenamiento
    storeFilter.value = '';
    sortOrder.value = 'dealRating'; 

    currentSearchTitle = title;
    currentPage = 0;
    gamesGrid.innerHTML = '';
    loadMoreButton.classList.add('hidden');

    loadingIndicator.classList.remove('hidden');
    errorMessage.classList.add('hidden');

    try {
        // Paso 1: Buscar el GameID usando /games
        const gamesResponse = await fetch(`${BASE_URL}/games?title=${encodeURIComponent(title)}&limit=1`);
        if (!gamesResponse.ok) {
            throw new Error(`Error al buscar título: ${gamesResponse.status}`);
        }
        const gamesData = await gamesResponse.json();

        if (gamesData.length === 0) {
            renderGameCards([], false); // Muestra el mensaje de "No se encontraron ofertas"
            return;
        }

        const gameID = gamesData[0].gameID;

        // Paso 2: Usar el GameID para buscar todas las ofertas de ese juego en todas las tiendas
        const dealsResponse = await fetch(`${BASE_URL}/deals?id=${gameID}`);
        if (!dealsResponse.ok) {
            throw new Error(`Error al buscar ofertas por GameID: ${dealsResponse.status}`);
        }
        const dealsData = await dealsResponse.json();
        
        // La respuesta de /deals?id=X es un objeto, no un array. Necesitamos Deals
        const dealsArray = dealsData.deals || []; 

        // 3. Renderizar (La búsqueda no usa paginación/Ver más de forma simple, renderizamos todo)
        renderGameCards(dealsArray, false);

    } catch (error) {
        console.error("Error en la búsqueda por título:", error);
        document.getElementById('error-text').textContent = `Fallo en la búsqueda: ${error.message}`;
        errorMessage.classList.remove('hidden');
    } finally {
        loadingIndicator.classList.add('hidden');
    }
}

/**
 * Abre y llena el modal con los detalles de una oferta específica.
 * @param {string} dealID - ID de la oferta a buscar.
 */
async function openDetailModal(dealID) {
    modalTitle.textContent = 'Cargando detalle...';
    modalContent.innerHTML = '';
    detailModal.classList.remove('hidden');
    
    // Puedes añadir un spinner rápido dentro del modal si lo deseas
    modalContent.innerHTML = '<div class="text-center p-4"><div class="animate-spin rounded-full h-8 w-8 border-b-4 border-indigo-500 mx-auto"></div></div>';

    try {
        const response = await fetch(`${BASE_URL}/deals?id=${dealID}`);
        if (!response.ok) {
            throw new Error(`Error al obtener detalle: ${response.status}`);
        }
        const data = await response.json();
        const deal = data.gameInfo;
        const cheapestDeal = data.cheapestPrice;
        
        modalTitle.textContent = deal.name;
        
        // Obtener el nombre de la tienda (CheapShark no siempre lo provee directamente, 
        // pero podemos usar el ID si tu HTML lo define o si lo precargamos)
        // Por simplicidad, usaremos un nombre de tienda genérico aquí.
        const storeName = "Cheapest Store"; 
        
        modalContent.innerHTML = `
            <div class="flex flex-col md:flex-row gap-4">
                <img src="${deal.thumb}" alt="${deal.name}" class="w-full md:w-1/3 object-cover rounded-lg shadow-md">
                <div class="md:w-2/3">
                    <p class="text-gray-600 mb-4">${deal.publisher || 'Desconocido'}</p>
                    
                    <h4 class="text-xl font-semibold mb-2">Precio:</h4>
                    <ul class="list-disc list-inside space-y-1 mb-4">
                        <li class="text-gray-700">Precio Normal: <strong class="line-through text-lg text-gray-500">$${parseFloat(deal.retailPrice).toFixed(2)}</strong></li>
                        <li class="text-green-700">Precio en Oferta: <strong class="text-2xl font-bold">$${parseFloat(cheapestDeal.price).toFixed(2)}</strong></li>
                        <li class="text-indigo-700">Tienda: <strong>${storeName}</strong></li>
                    </ul>
                    
                    <a href="https://www.cheapshark.com/redirect?dealID=${dealID}" target="_blank"
                       class="inline-block bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-lg transition duration-200 mt-3">
                        Ir a la Tienda
                    </a>
                </div>
            </div>
        `;

    } catch (error) {
        console.error("Error al cargar el detalle:", error);
        modalTitle.textContent = 'Error al cargar el detalle';
        modalContent.innerHTML = `<p class="text-red-500">No se pudo cargar la información detallada de la oferta.</p>`;
    }
}

/**
 * Cierra el modal de detalle.
 */
function closeDetailModal() {
    detailModal.classList.add('hidden');
}


// ===============================================
// EVENT LISTENERS (Estructura Corregida)
// ===============================================

document.addEventListener('DOMContentLoaded', () => {
    // 1. Carga inicial de datos
    fetchDeals(); 
    
    // 2. Event Listeners para Interacciones
    
    // Búsqueda
    searchButton.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    });

    // Paginación "Ver más"
    loadMoreButton.addEventListener('click', () => {
        // Si estamos en un modo de búsqueda por título, no hay paginación simple (oculta el botón)
        // Si no estamos en búsqueda, cargamos la siguiente página de ofertas
        if (currentSearchTitle === '') {
            fetchDeals();
        } 
    });

    // Filtros y Ordenamiento (usan fetchDeals(true) para reiniciar la cuadrícula)
    sortOrder.addEventListener('change', () => fetchDeals(true));
    storeFilter.addEventListener('change', () => fetchDeals(true));

    // Modal
    closeModalButton.addEventListener('click', closeDetailModal);
    
    // Cerrar modal al hacer clic fuera
    detailModal.addEventListener('click', (e) => {
        if (e.target === detailModal) {
            closeDetailModal();
        }
    });
});