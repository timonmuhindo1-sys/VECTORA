/* Module distant VECTORA : nouveautés.
   Ce fichier peut être modifié dans GitHub sans nouvelle APK :
   l'application installée le récupère automatiquement. */
(function(){
  var panel=document.getElementById('panel');if(!panel)return;
  if(document.getElementById('moduleNouveautes'))return;
  var div=document.createElement('div');div.id='moduleNouveautes';
  div.innerHTML='<h3>Nouveautés</h3><p class="note">Module distant actif : '+
    'les nouvelles fonctionnalités publiées par Timon arrivent ici automatiquement, '+
    'sans réinstaller l\'application.</p>';
  panel.appendChild(div);
})();
