/* Module distant VECTORA : nouveautés, version 1.1.0.
   Publié à distance : l'application installée le récupère
   automatiquement, sans nouvelle APK. */
(function(){
  var panel=document.getElementById('panel');if(!panel)return;
  var old=document.getElementById('moduleNouveautes');if(old)old.remove();
  var div=document.createElement('div');div.id='moduleNouveautes';
  div.innerHTML='<h3>Nouveautés ✨</h3><p class="note">Test de mise à jour à distance réussi : '+
    'cette nouveauté est arrivée dans votre application depuis GitHub, '+
    'sans réinstaller VECTORA CAD. Version du module : 1.1.0.</p>';
  panel.appendChild(div);
})();
