const run_button = document.getElementById("run_button");
const expr_input = document.getElementById("expr_input");
const result_box = document.getElementById("result_box");

// Just for printing.
let iter = 0;

// helper fcns
function ord(str) {
  return str.charCodeAt(0);
}
const toChar = String.fromCharCode;

// Run the check function over all possible inputs. After each run,
// update the results array. The results array is an array r[20] whose
// value is a tristate: definitely true, definitely false, or unknown.
function brute_force(check_fcn) {
  let r = Array(20);
  // Fill with zeroes (this feels stupid, probably a better way to do
  // in JavaScript).
  for (let i = 0; i < 20; ++i) {
    r[i] = 0;
  }
  let first_solution = true;
  for (let v = 0; v < 1 << 20; ++v) {
    if (!check_fcn(v)) {
      // Not a valid solution.
      continue;
    }

    let v_copy = v;
    if (first_solution) {
      first_solution = false;
      // Copy v to output array.
      for (let i = 0; i < 20; ++i, v_copy >>= 1) {
        r[i] = v_copy & 1;
      }
      continue;
    }

    for (let i = 0; i < 20; ++i, v_copy >>= 1) {
      if (r[i] >= 0 && r[i] != (v_copy & 1)) {
        r[i] = -1; // unknown
      }
    }
  }

  if (first_solution) {
    // no result
    return null;
  }

  return r;
}

function plot_result(result) {
  if (!result) {
    return "No possible solutions";
  }

  let domText = "";
  for (let r = 0; r < 5; ++r) {
    domText += "<div>";
    for (let c = 0; c < 4; ++c) {
      const result_type_str =
        result[c * 5 + r] == -1
          ? "unknown"
          : result[c * 5 + r]
          ? "innocent"
          : "criminal";
      const square_name = `${toChar(ord("A") + c)}${toChar(ord("1") + r)}`;
      domText += `<pre class="result_square result_${result_type_str}">${square_name}</pre>`;
    }
    domText += "</div>";
  }
  return domText;
}

// Compiles a <select_atom> (see below), returning the set of matching
// cells. For example select_atom("COL(B)") returns the set {"B1",
// "B2", "B3", "B4", "B5"}.
function select_atom(select_atom) {
  const match = select_atom.match(/^([A-Z]+)\((.*)\)$/);
  if (!match) {
    throw Error(`Invalid select atom '${select_atom}'`);
  }
  const op = match[1];
  const arg = match[2];
  let result_set = new Set();
  switch (op) {
    case "ROW":
      const row = ord(arg) - ord("0");
      if (row < 1 || row > 5) {
        throw Error(`Invalid row '${arg}' in select atom '${select_atom}'`);
      }
      for (let col = ord("A"); col <= ord("D"); ++col) {
        result_set.add(`${toChar(col)}${row}`);
      }
      break;
    case "COL":
      const col = ord(arg) - ord("A");
      if (col < 0 || col > 3) {
        throw Error(`Invalid col '${arg}' in select atom '${select_atom}'`);
      }
      for (let row = 1; row <= 5; ++row) {
        result_set.add(`${arg}${row}`);
      }
      break;
    case "NEIGHBOR":
      const col2 = ord(arg[0]) - ord("A");
      const row2 = ord(arg[1]) - ord("0");
      if (row2 < 1 || row2 > 5 || col2 < 0 || col2 > 3) {
        throw Error(`Invalid cell '${arg}' in select atom '${select_atom}'`);
      }
      function tryAdd(c, r) {
        if (r < 1 || r > 5 || c < 0 || c > 3) {
          return;
        }
        result_set.add(`${toChar(c + ord("A"))}${r}`);
      }
      tryAdd(col2 - 1, row2 - 1);
      tryAdd(col2 + 0, row2 - 1);
      tryAdd(col2 + 1, row2 - 1);
      tryAdd(col2 - 1, row2 + 0);
      tryAdd(col2 + 1, row2 + 0);
      tryAdd(col2 - 1, row2 + 1);
      tryAdd(col2 + 0, row2 + 1);
      tryAdd(col2 + 1, row2 + 1);
      break;
    case "EDGE":
      for (let r = 2; r < 5; ++r) {
        result_set.add(`A${r}`);
        result_set.add(`D${r}`);
      }
      for (let c = 1; c < 3; ++c) {
        result_set.add(`${toChar(c + ord("A"))}1`);
        result_set.add(`${toChar(c + ord("A"))}5`);
      }
    // fallthrough
    case "CORNER":
      result_set.add("A1");
      result_set.add("A5");
      result_set.add("D1");
      result_set.add("D5");
      break;
    default:
      throw Error(`Unknown opcode '${op}' in select atom '${select_atom}'`);
  }
  return result_set;
}

// Compiles "SELECT[<select_expr>]" expressions. The result of the
// select expression is the number of innocents that match the
// selection.
//
// Where <select_expr> can be of one of the forms:
//   <select_expr> = <select_atom>
//   <select_expr> = <select_expr> AND <select_expr>
//   <select_expr> = <select_expr> OR <select_expr>
//
// where <select_atom> can be of one of the forms:
//   <select_atom> = ROW(<int>)
//   <select_atom> = COL(<char>)
//   <select_atom> = NEIGHBOR(<cell>)
//   <select_atom> = EDGE()
//   <select_atom> = CORNER()
//
// For example, the following expression ensures that B2 has exactly
// one innocent neighbor in row A:
//
//   SELECT[ROW(A) && NEIGHBOR(B2)] == 3
//
// and the following says that exactly C3 and A3 have exactly one
// criminal neighbor:
//
//   SELECT[NEIGHBOR(A3) and NEIGHBOR(C3)] == 2
//
// "AND" and "OR" operators have left-associative and have equal
// precedence.
//
// "SELECTC[<select_expr>]" does the same but instead counts criminals
// matching <select_expr>.
function compile_select_expr(select_expr, count_innocent) {
  const words = select_expr.split(" ");
  let op = "OR";
  let result_set = new Set();
  for (let i = 0; i < words.length; ++i) {
    const word = words[i];
    if (word == "") {
      continue;
    }
    if (word == "AND" || word == "OR") {
      // opcode
      op = word;
    } else {
      // operand
      const atom_result_set = select_atom(word);
      if (op == "AND") {
        result_set = result_set.intersection(atom_result_set);
      } else if (op == "OR") {
        result_set = result_set.union(atom_result_set);
      } else {
        throw Error(`Missing operation in select expression before '${word}'!`);
      }
      op = "";
    }
  }

  if (result_set.size == 0) {
    // matches no elements
    return "0";
  }

  if (!count_innocent) {
    // We want to count the criminals, so we have to invert all the
    // atoms.
    result_set = [...result_set].map((cell) => `!${cell}`);
  }

  // Turn result_set into a sum expression.
  return `(${[...result_set].join("+")})`;
}

function run_solver() {
  const raw_expr = expr_input.value.toUpperCase();
  const compiled_select_expr = raw_expr
    .replace(/SELECT\[([^\]]+)\]/g, (_, expr) =>
      compile_select_expr(expr, true),
    )
    .replace(/SELECTC\[([^\]]+)\]/g, (_, expr) =>
      compile_select_expr(expr, false),
    );
  // turn each atom into a linear index into a bool array v[20]. E.g.,
  // "c1" -> (multidimensional index v[2][0]) == v[2*5 + 0]
  const compiled_expr = compiled_select_expr.replace(/[A-D][1-5]/g, (expr) => {
    const c = ord(expr[0]) - ord("A");
    const r = ord(expr[1]) - ord("1");
    return `((v >> ${c * 5 + r}) & 1)`;
  });
  // Super unsafe!
  try {
    eval(`function check_fcn(v) { return ${compiled_expr}; }`);
  } catch (e) {
    throw Error(`Unable to eval compiled expression ${compiled_expr}: ${e}`);
  }

  const start = performance.now();
  const result = brute_force(check_fcn);
  const end = performance.now();

  // Append to output.
  const this_result_box = document.createElement("div");
  this_result_box.innerHTML = `<hr>
<div>Iteration ${++iter}: <code>${raw_expr}</code> (elapsed=${(
    end - start
  ).toFixed(6)}ms)</div>
<div>Select expressions compile to <code>${compiled_select_expr}</code></div>
<div>${plot_result(result)}</div>`;
  result_box.prepend(this_result_box);
}

run_button.addEventListener("click", run_solver);
expr_input.addEventListener("keydown", (evt) => {
  if (evt.key == "Enter" && evt.ctrlKey) {
    run_solver();
  }
});
