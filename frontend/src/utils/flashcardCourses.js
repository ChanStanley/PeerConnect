export const COURSES = [
  {
    id: "os", code: "CSCI 340", name: "Operating Systems", category: "Computer Science",
    cards: [
      ["What is an operating system?", "Software that manages hardware and provides services to applications."],
      ["What is a process?", "A program that is currently executing."],
      ["What is a thread?", "A unit of execution within a process."],
      ["What is a context switch?", "Saving one process's state and loading another's."],
      ["What is deadlock?", "Processes waiting indefinitely for resources held by each other."],
      ["What is virtual memory?", "A system that maps virtual addresses to physical memory."],
      ["What is a race condition?", "When results depend on the timing of concurrent operations."],
      ["What is a semaphore?", "A synchronization tool for controlling access to shared resources."],
      ["What is a system call?", "A request from an application for a kernel service."],
      ["What is round-robin scheduling?", "Giving each ready process a time slice in rotation."]
    ]
  },
  {
    id: "discrete", code: "CSCI 150", name: "Discrete Structures", category: "Mathematics",
    cards: [
      ["What is a proposition?", "A statement that is either true or false."],
      ["What is a tautology?", "A statement true under every truth assignment."],
      ["What does ∀ mean?", "For all elements in the domain."],
      ["What does ∃ mean?", "There exists at least one element."],
      ["When is P → Q false?", "When P is true and Q is false."],
      ["What is a bijection?", "A function that is both one-to-one and onto."],
      ["What is a power set?", "The set of all subsets of a set."],
      ["What is mathematical induction?", "Proving a base case and an inductive step."],
      ["What is a graph?", "A collection of vertices and edges."],
      ["What is De Morgan's law for NOT(P AND Q)?", "NOT P OR NOT Q."]
    ]
  },
  {
    id: "architecture", code: "CSCI 260", name: "Computer Architecture II", category: "Computer Science",
    cards: [
      ["What is an ISA?", "The instruction set interface between software and hardware."],
      ["What is pipelining?", "Overlapping instruction stages to improve throughput."],
      ["What is a cache?", "Small, fast memory storing frequently accessed data."],
      ["What is a CPU register?", "A small, fast storage location inside the processor."],
      ["What is a data hazard?", "An instruction dependency that affects pipeline execution."],
      ["What is branch prediction?", "Predicting a branch outcome before it resolves."],
      ["What is RISC?", "Reduced Instruction Set Computer."],
      ["What is an ALU?", "The arithmetic logic unit."],
      ["What is a cache miss?", "When requested data is not found in the cache."],
      ["What is instruction latency?", "The time required to complete an instruction."]
    ]
  },
  {
    id: "structures", code: "CSCI 235", name: "Software Analysis and Design II", category: "Computer Science",
    cards: [
      ["What is an array?", "A collection of indexed elements."],
      ["What is a linked list?", "Nodes connected through references or pointers."],
      ["What is a stack?", "A last-in, first-out data structure."],
      ["What is a queue?", "A first-in, first-out data structure."],
      ["What is a binary tree?", "A tree where each node has at most two children."],
      ["What is a hash table?", "A structure mapping keys to values using hashing."],
      ["What is recursion?", "A function calling itself to solve smaller subproblems."],
      ["What is Big O notation?", "A description of asymptotic resource growth."],
      ["What is binary search?", "Searching sorted data by repeatedly halving the search range."],
      ["What is a heap?", "A tree-based structure satisfying a heap-order property."]
    ]
  },
  {
    id: "logic", code: "CSCI 275", name: "Symbolic Logic", category: "Mathematics",
    cards: [
      ["What is a valid argument?", "True premises cannot lead to a false conclusion."],
      ["What is a sound argument?", "A valid argument with true premises."],
      ["What does ∧ mean?", "Logical AND."],
      ["What does ∨ mean?", "Logical OR, inclusive."],
      ["What does ¬ mean?", "Logical NOT."],
      ["What does → mean?", "Material implication."],
      ["What does ↔ mean?", "Biconditional: both statements have the same truth value."],
      ["What is a contradiction?", "A statement false under every truth assignment."],
      ["What is modus ponens?", "From P and P → Q, conclude Q."],
      ["What is modus tollens?", "From P → Q and ¬Q, conclude ¬P."]
    ]
  },
  {
    id: "database", code: "DATABASES", name: "Database Systems", category: "Computer Science",
    cards: [
      ["What is a database?", "An organized collection of data."],
      ["What is SQL?", "Structured Query Language."],
      ["What is a primary key?", "A column or combination of columns uniquely identifying a row."],
      ["What is a foreign key?", "A field referencing a key in another table."],
      ["What does SELECT do?", "Retrieves data from a database."],
      ["What does INSERT do?", "Adds new rows to a table."],
      ["What does UPDATE do?", "Modifies existing rows."],
      ["What does DELETE do?", "Removes rows."],
      ["What is normalization?", "Organizing relational data to reduce redundancy and anomalies."],
      ["What is a JOIN?", "Combining related rows from tables."]
    ]
  },
  {
    id: "intro", code: "CSCI 127", name: "Introduction to Computer Science", category: "Computer Science",
    cards: [
      ["What is an algorithm?", "A sequence of steps used to solve a problem."],
      ["What is a variable?", "A name that refers to a stored value."],
      ["What is a loop?", "A structure that repeats instructions."],
      ["What is a conditional?", "A statement that chooses what code runs based on a condition."],
      ["What is a function?", "A reusable block of code that performs a task."],
      ["What is a Boolean?", "A value that is either true or false."],
      ["What is a list?", "An ordered collection of values."],
      ["What is debugging?", "Finding and fixing problems in code."]
    ]
  },
  {
    id: "cs135", code: "CSCI 135", name: "Software Analysis and Design I", category: "Computer Science",
    cards: [
      ["What is a compiler?", "A program that translates source code into another form, often machine code."],
      ["What is a parameter?", "A variable that receives input in a function."],
      ["What is a return value?", "The result a function sends back to its caller."],
      ["What is an array?", "A collection of elements accessed using indexes."],
      ["What is a pointer in C++?", "A variable that stores a memory address."],
      ["What is a reference in C++?", "An alternative name for an existing object."],
      ["What is a class?", "A definition that groups data and related functions."],
      ["What is encapsulation?", "Keeping related data and behavior together while controlling access."]
    ]
  },
  {
    id: "cs160", code: "CSCI 160", name: "Computer Architecture I", category: "Computer Science",
    cards: [
      ["What is binary?", "A number system that uses only 0 and 1."],
      ["What is a bit?", "A single binary digit."],
      ["What is a byte?", "A group of eight bits."],
      ["What is a logic gate?", "A circuit that performs a Boolean operation."],
      ["What does an AND gate do?", "Outputs 1 only when all its inputs are 1."],
      ["What does an OR gate do?", "Outputs 1 when at least one input is 1."],
      ["What is a flip-flop?", "A circuit that can store one bit of information."],
      ["What is an instruction cycle?", "The steps a CPU takes to fetch, decode, and execute an instruction."]
    ]
  },
  {
    id: "cs265", code: "CSCI 265", name: "Computer Theory I", category: "Computer Science",
    cards: [
      ["What is a finite automaton?", "A mathematical model with a finite number of states."],
      ["What is a DFA?", "A deterministic finite automaton."],
      ["What is an NFA?", "A nondeterministic finite automaton."],
      ["What is an alphabet in automata theory?", "A finite set of symbols."],
      ["What is a string?", "A finite sequence of symbols from an alphabet."],
      ["What is a regular language?", "A language recognized by a finite automaton."],
      ["What is a regular expression?", "A notation used to describe regular languages."],
      ["What is an accepting state?", "A state indicating that an input string is accepted."]
    ]
  },
  {
    id: "cs335", code: "CSCI 335", name: "Software Analysis and Design III", category: "Computer Science",
    cards: [
      ["What is algorithm complexity?", "A measure of how an algorithm's resource use grows with input size."],
      ["What does O(n) mean?", "An asymptotic upper bound that grows linearly with input size."],
      ["What is divide and conquer?", "Solving a problem by breaking it into smaller subproblems."],
      ["What is merge sort?", "A sorting algorithm that divides and merges sorted portions."],
      ["What is a greedy algorithm?", "An algorithm that makes a locally optimal choice at each step."],
      ["What is dynamic programming?", "Solving overlapping subproblems and storing their results."],
      ["What is a graph traversal?", "A method for visiting vertices in a graph."],
      ["What is Dijkstra's algorithm?", "An algorithm for shortest paths with nonnegative edge weights."]
    ]
  },
  {
    id: "image", code: "CSCI 39534", name: "Digital Image Processing", category: "Computer Science",
    cards: [
      ["What is a pixel?", "The smallest addressable element of a digital image."],
      ["What is image resolution?", "The number of pixels in an image's dimensions."],
      ["What is a grayscale image?", "An image represented using intensity values."],
      ["What is a histogram?", "A count of how often different pixel intensities occur."],
      ["What is image filtering?", "Applying an operation to change or analyze pixel values."],
      ["What is a convolution kernel?", "A small matrix used to calculate filtered pixel values."],
      ["What is edge detection?", "Identifying areas where image intensity changes sharply."],
      ["What is image segmentation?", "Dividing an image into meaningful regions."]
    ]
  },
  {
    id: "web", code: "CSCI 39548", name: "Practical Web Development", category: "Computer Science",
    cards: [
      ["What does HTML do?", "Defines the structure and content of a webpage."],
      ["What does CSS do?", "Controls the presentation and layout of a webpage."],
      ["What does JavaScript do?", "Adds behavior and interactivity to webpages."],
      ["What is the DOM?", "A tree representation of a document that code can interact with."],
      ["What is an event listener?", "Code that responds when a specified event occurs."],
      ["What is responsive design?", "Designing layouts that adapt to different screen sizes."],
      ["What is a CSS class?", "A reusable selector used to apply styles to elements."],
      ["What is localStorage?", "Browser storage that can persist key-value data between visits."]
    ]
  },
  {
    id: "matrix", code: "MATH 160", name: "Matrix Algebra", category: "Mathematics",
    cards: [
      ["What is a matrix?", "A rectangular arrangement of numbers or other elements."],
      ["What is a vector?", "An ordered collection of values."],
      ["What is matrix multiplication?", "Combining matrices using row-by-column dot products."],
      ["What is the identity matrix?", "A square matrix with ones on the diagonal and zeros elsewhere."],
      ["What is a determinant?", "A scalar associated with a square matrix."],
      ["What is an inverse matrix?", "A matrix that multiplies with the original to give the identity matrix."],
      ["What is a transpose?", "A matrix formed by switching rows and columns."],
      ["What is a linear transformation?", "A function that preserves vector addition and scalar multiplication."]
    ]
  },
  {
    id: "stats", code: "STAT 213", name: "Introduction to Applied Statistics", category: "Mathematics",
    cards: [
      ["What is the mean?", "The sum of values divided by the number of values."],
      ["What is the median?", "The middle value after sorting the data."],
      ["What is the mode?", "The most frequently occurring value."],
      ["What is standard deviation?", "A measure of how spread out values are around the mean."],
      ["What is probability?", "A measure of how likely an event is."],
      ["What is a sample?", "A subset of a population used for analysis."],
      ["What is a confidence interval?", "An interval calculated by a method with a stated long-run coverage rate."],
      ["What is correlation?", "A measure of the direction and strength of association between variables."]
    ]
  },
  {
    id: "calc2", code: "MATH 155", name: "Calculus II", category: "Mathematics",
    cards: [
      ["What is integration?", "Finding an antiderivative or calculating accumulated change."],
      ["What is a definite integral?", "An integral evaluated between specified limits."],
      ["What is integration by parts?", "A technique based on the product rule for derivatives."],
      ["What is a sequence?", "An ordered list of numbers."],
      ["What is a series?", "A sum of terms from a sequence."],
      ["What does convergence mean?", "Approaching a finite limit."],
      ["What is a Taylor series?", "A power series built from a function's derivatives at a point."],
      ["What is an improper integral?", "An integral with an infinite limit or an unbounded integrand."]
    ]
  },
  {
    id: "pol204", code: "POLSC 20462", name: "Modern Islamic Political Thought", category: "Political Science",
    cards: [
      ["What is political thought?", "The study of ideas about authority, government, and political life."],
      ["What is sovereignty?", "Supreme authority within a political system."],
      ["What is political legitimacy?", "The accepted right of an authority to govern."],
      ["What is reformism?", "An approach that seeks change through reforms rather than complete replacement."],
      ["What is a caliphate?", "A historical institution of Muslim political leadership."],
      ["What is constitutionalism?", "The principle that government authority should be limited by constitutional rules."],
      ["What is secularism?", "An approach to the relationship between religion and state institutions."],
      ["What is political pluralism?", "The recognition of multiple groups and perspectives in political life."]
    ]
  },
  {
    id: "pol213", code: "POLSC 213", name: "Political Parties and Elections", category: "Political Science",
    cards: [
      ["What is a political party?", "An organization that seeks political influence, often through elections."],
      ["What is an electoral system?", "The rules used to turn votes into election outcomes."],
      ["What is proportional representation?", "An electoral system that allocates seats roughly in proportion to votes."],
      ["What is a primary election?", "An election used to select candidates for a later election."],
      ["What is voter turnout?", "The share of eligible or registered voters who participate in an election."],
      ["What is incumbency?", "The condition of currently holding an elected office."],
      ["What is a coalition government?", "A government formed by multiple political parties."],
      ["What is political polarization?", "Increasing division between political groups or viewpoints."]
    ]
  },
  {
    id: "pol271", code: "POLSC 271", name: "International Politics of the Americas", category: "Political Science",
    cards: [
      ["What are international relations?", "The study of interactions among states and other international actors."],
      ["What is diplomacy?", "Managing relationships through communication and negotiation."],
      ["What is foreign policy?", "A government's approach to relations with other countries."],
      ["What is regional integration?", "Countries coordinating or combining policies and institutions within a region."],
      ["What is the OAS?", "The Organization of American States."],
      ["What is sovereignty?", "A state's authority over its territory and domestic affairs."],
      ["What is a trade agreement?", "An agreement setting rules for trade between parties."],
      ["What is multilateralism?", "Cooperation among three or more countries."]
    ]
  },
  {
    id: "pol283", code: "POLSC 283", name: "Terrorism", category: "Political Science",
    cards: [
      ["What is terrorism?", "A contested term generally referring to violence or threats intended to intimidate or influence a wider audience for political purposes."],
      ["What is radicalization?", "A process through which someone adopts increasingly extreme beliefs, sometimes including support for violence."],
      ["What is counterterrorism?", "Policies and actions intended to prevent or respond to terrorism."],
      ["What is an insurgency?", "An organized challenge to an established authority, often involving armed conflict."],
      ["What is political violence?", "Violence used for political purposes."],
      ["What is propaganda?", "Communication intended to influence attitudes or behavior."],
      ["What is asymmetric conflict?", "Conflict between opponents with substantially different capabilities."],
      ["What is international cooperation?", "Countries working together to address shared problems."]
    ]
  }
];
