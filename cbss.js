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
    return [];
  }

  return r;
}

function dump_result(result) {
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

function run_solver() {
  // turn each atom into a linear index into a bool array v[20]. E.g.,
  // "c1" -> (multidimensional index v[2][0]) == v[2*5 + 0]
  const raw_expr = expr_input.value;
  const expr = raw_expr.replace(/[a-dA-D][1-5]/g, (expr) => {
    const c = (ord(expr[0]) | 0x20) - ord("a");
    const r = ord(expr[1]) - ord("1");
    return `((v >> ${c * 5 + r}) & 1)`;
  });
  // Super unsafe!
  eval(`function check_fcn(v) { return ${expr}; }`);

  const start = performance.now();
  const result = brute_force(check_fcn);
  const end = performance.now();

  // Append to output.
  const this_result_box = document.createElement("div");
  this_result_box.innerHTML = `<hr>
<div>Iteration ${++iter}: <code>${raw_expr}</code> (elapsed=${(
    end - start
  ).toFixed(6)}ms)</div>
<div>Compiles to <code>${expr}</code></div>
<div>${dump_result(result)}</div>`;
  result_box.prepend(this_result_box);
}

run_button.addEventListener("click", run_solver);
expr_input.addEventListener("keydown", (evt) => {
  if (evt.key == "Enter" && evt.shiftKey) {
    run_solver();
  }
});
