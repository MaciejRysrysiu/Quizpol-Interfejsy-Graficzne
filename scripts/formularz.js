const formularz = document.getElementById('formularz-tworzenie-quizu');
const kontenerPytan = document.getElementById('kontener-pytan');
const przycikDodaj = document.getElementById('dodaj-pytanie');
const statusZapisu = document.getElementById('formularz-status');

let licznikPytan = 0;

function dodajBlokPytania(){
    licznikPytan++;
    const numerGrupy = `pytanie-${licznikPytan}`
    const blok = document.createElement('div');
    blok.className = 'blok-pytania';
    blok.innerHTML = `
        <div class="pytanie-naglowek">
            <strong>Pytanie</strong>
            <button type="button" class="usun-pytanie">Usuń</button>
        </div>
        <input type="text" class="tresc-pytania" required>
        <div class="odpowiedzi">
            ${[0, 1, 2, 3].map(
                (indeks) => `
                <label class="wiersz-odpowiedzi">
                <input type="radio" name="${numerGrupy}" value="${indeks}" ${indeks === 0 ? "checked" : ""}>
                <input type="text" class="tekst-odpowiedzi" required placeholder="Odpowiedz ${indeks + 1}">
                </label>
                `
            ).join("")}
        </div>
    `
    blok.querySelector(".usun-pytanie").addEventListener("click", () => {
        if(kontenerPytan.children.length > 1){
            blok.remove()
        }
    })
    kontenerPytan.appendChild(blok)
}
przycikDodaj.addEventListener("click", dodajBlokPytania)
dodajBlokPytania()