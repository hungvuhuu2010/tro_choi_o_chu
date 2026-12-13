const MAX_TEAMS = 8;

export function createScoreboard(containerEl, teams, { onChange } = {}) {
  if (!Array.isArray(teams) || teams.length === 0) {
    teams = [
      { name: 'Đội 1', score: 0 },
      { name: 'Đội 2', score: 0 }
    ];
  }

  function notify() {
    onChange?.(teams);
  }

  function addTeam() {
    if (teams.length >= MAX_TEAMS) return;
    teams.push({
      name: `Đội ${teams.length + 1}`,
      score: 0
    });
    render();
    notify();
  }

  function removeTeam(idx) {
    if (teams.length <= 1) return;
    teams.splice(idx, 1);
    render();
    notify();
  }

  function render() {

    containerEl.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'scoreboard-header';

    const title = document.createElement('h3');
    title.textContent = `Bảng điểm (${teams.length}/${MAX_TEAMS} đội)`;

    const btnAdd = document.createElement('button');
    btnAdd.type = 'button';
    btnAdd.className = 'btn btn-secondary btn-sm';
    btnAdd.textContent = '+ Thêm đội';
    btnAdd.disabled = teams.length >= MAX_TEAMS;
    btnAdd.addEventListener('click', addTeam);

    header.append(title, btnAdd);
    containerEl.appendChild(header);
	
    const grid = document.createElement('div');

    grid.className = 'score-teams';



    teams.forEach((team, idx) => {

      const box = document.createElement('div');

      box.className = 'team-box';

	  const topRow = document.createElement('div');
	  topRow.className = 'team-top-row';


      const name = document.createElement('div');

      name.textContent = team.name;

      name.style.fontWeight = '600';

      name.contentEditable = 'true';
      name.title = 'Bấm để đổi tên đội';
      name.addEventListener('blur', () => {
        const cleaned = name.textContent.trim();
        team.name = cleaned || `Đội ${idx + 1}`;
        name.textContent = team.name;
        notify();
      });

      topRow.appendChild(name);

      if (teams.length > 1) {
        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'btn-icon';
        btnDel.textContent = '×';
        btnDel.title = 'Xóa đội';
        btnDel.addEventListener('click', () => removeTeam(idx));
        topRow.appendChild(btnDel);
      }

      const score = document.createElement('div');

      score.className = 'team-score';

      score.textContent = team.score;



      const btns = document.createElement('div');

      btns.className = 'team-btns';



      const minus = document.createElement('button');

      minus.type = 'button';

      minus.textContent = '-10';

      minus.addEventListener('click', () => {

        team.score -= 10;

        render();
		
		notify();

      });



      const plus = document.createElement('button');

      plus.type = 'button';

      plus.textContent = '+10';

      plus.addEventListener('click', () => {

        team.score += 10;

        render();

		notify();
      });



      btns.append(minus, plus);

      box.append(topRow, score, btns);

      grid.appendChild(box);

    });



    containerEl.appendChild(grid);

  }



  render();

  return { render, getTeams: () => teams };

}